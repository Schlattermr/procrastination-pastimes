import { createSocket } from 'node:dgram';
import { createServer } from 'node:https';
import { fileURLToPath } from 'node:url';
import { getCertificate } from '@vitejs/plugin-basic-ssl';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// The browser only talks to this server, which passes API calls on. That way other devices on the network
// can play without the API being exposed. xfwd tells the API who the request is really from.
const proxy = { '/api': { target: 'http://localhost:5013', xfwd: true } };

// No other site may show this one in a frame, where it could trick players into clicking things
const headers = {
  'Content-Security-Policy': "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
};
// The built app also only loads its own files. The development server needs inline scripts, so it can't have this.
const strictHeaders = {
  ...headers,
  'Content-Security-Policy': `default-src 'self'; img-src 'self' data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; ${headers['Content-Security-Policy']}`,
};

// "npm run lan" shares the built app with other devices on this port. It has to be HTTPS, or their browsers don't allow the
// camera, microphone and motion sensors. The certificate is made here, so every device shows a warning the first time.
const LAN_PORT = 3443;
const certificates = fileURLToPath(new URL('node_modules/.lan', import.meta.url));

// Tells the invite page which address other devices can reach, if this server is shared with them.
// Connecting a UDP socket sends nothing; it only shows which of this computer's addresses would be used.
const findAddress = () => new Promise((resolve) => {
  const socket = createSocket('udp4');
  const finish = (address) => { socket.close(); resolve(address); };
  socket.once('error', () => finish(null));
  socket.connect(9, '192.0.2.1', () => finish(socket.address().address));
});
const answer = (isShared) => async (req, res) => {
  const address = isShared ? await findAddress() : null;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ origin: address && `https://${address}:${LAN_PORT}` }));
};
const network = (isShared) => ({
  name: 'network',
  configureServer: ({ middlewares }) => { middlewares.use('/network-address', answer(false)); },
  configurePreviewServer: async ({ middlewares, httpServer, config }) => {
    middlewares.use('/network-address', answer(isShared));
    if (!isShared) return;
    const certificate = await getCertificate(certificates, 'procrastination-pastimes', undefined, 365);
    const shared = createServer({ key: certificate, cert: certificate }, middlewares);
    shared.on('error', (error) => config.logger.error(`Can't share the arcade with other devices: ${error.message}`));
    shared.listen(LAN_PORT, '0.0.0.0', async () => config.logger.info(`Other devices: https://${await findAddress()}:${LAN_PORT}/`));
    httpServer.on('close', () => shared.close());
  },
});

export default defineConfig(({ mode }) => ({
  plugins: [react(), network(mode === 'lan')],
  server: { port: 3000, strictPort: true, open: true, proxy, headers },
  preview: { port: 3000, strictPort: true, proxy, headers: strictHeaders }, // Used by "npm run lan" too
  build: { outDir: 'build' },
  test: { environment: 'jsdom', globals: true, setupFiles: './src/setupTests.js', include: ['src/**/*.test.{js,jsx}'] },
}));
