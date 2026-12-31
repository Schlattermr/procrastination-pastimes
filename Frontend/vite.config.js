import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// The browser only talks to this server, which passes API calls on. That way other devices on the network
// can play without the API being exposed. xfwd tells the API who the request is really from.
const proxy = { '/api': { target: 'http://localhost:5013', xfwd: true } };

export default defineConfig({
  plugins: [react()],
  server: { port: 3000, strictPort: true, open: true, proxy },
  preview: { port: 3000, strictPort: true, proxy }, // Used by "npm run lan"
  build: { outDir: 'build' },
  test: { environment: 'jsdom', globals: true, setupFiles: './src/setupTests.js' },
});
