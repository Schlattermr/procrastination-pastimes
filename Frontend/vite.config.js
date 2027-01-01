import { createSocket } from 'node:dgram';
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

// Tells the invite page which address other devices can reach, if "npm run lan" shares this server with them.
// Connecting a UDP socket sends nothing; it only shows which of this computer's addresses would be used.
const findAddress = () => new Promise((resolve) => {
  const socket = createSocket('udp4');
  const finish = (address) => { socket.close(); resolve(address); };
  socket.once('error', () => finish(null));
  socket.connect(9, '192.0.2.1', () => finish(socket.address().address));
});
const answer = ({ host, port }) => async (req, res) => {
  const address = host ? await findAddress() : null;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ origin: address && `http://${address}:${port}` }));
};
const networkAddress = {
  name: 'network-address',
  configureServer: ({ middlewares, config }) => { middlewares.use('/network-address', answer(config.server)); },
  configurePreviewServer: ({ middlewares, config }) => { middlewares.use('/network-address', answer(config.preview)); },
};

export default defineConfig({
  plugins: [react(), networkAddress],
  server: { port: 3000, strictPort: true, open: true, proxy, headers },
  preview: { port: 3000, strictPort: true, proxy, headers: strictHeaders }, // Used by "npm run lan"
  build: { outDir: 'build' },
  test: { environment: 'jsdom', globals: true, setupFiles: './src/setupTests.js', include: ['src/**/*.test.{js,jsx}'] },
});
