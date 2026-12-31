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

export default defineConfig({
  plugins: [react()],
  server: { port: 3000, strictPort: true, open: true, proxy, headers },
  preview: { port: 3000, strictPort: true, proxy, headers: strictHeaders }, // Used by "npm run lan"
  build: { outDir: 'build' },
  test: { environment: 'jsdom', globals: true, setupFiles: './src/setupTests.js' },
});
