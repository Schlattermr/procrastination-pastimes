import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

// Starts the API and the built app, as "npm run lan" serves it, and uses the Chrome on this computer.
// CHROMIUM_PATH picks another browser.
const { CHROMIUM_PATH: executablePath, CI } = process.env;
const args = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']; // A camera and microphone for the party games

// The tests have a database of their own, so their players don't end up in yours
process.env.DatabaseFile = fileURLToPath(new URL('node_modules/.e2e/arcade.db', import.meta.url));

export default defineConfig({
  testDir: './e2e',
  workers: 1, // In order: the last test uses up the logins allowed per minute
  forbidOnly: Boolean(CI),
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3000',
    ...(executablePath ? { launchOptions: { executablePath, args } } : { channel: 'chrome', launchOptions: { args } }),
  },
  webServer: [
    {
      command: 'dotnet run --project ../Backend/BackendAPI/BackendAPI.csproj',
      url: 'http://localhost:5013/api/Leaderboard',
      reuseExistingServer: !CI,
      timeout: 120_000,
    },
    { command: 'npm run build && npm run preview', url: 'http://localhost:3000' },
  ],
});
