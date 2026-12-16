import { defineConfig } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(rootDir, '../backend');

// Ports dédiés aux E2E pour ne jamais toucher aux serveurs de développement
// (API :3000 sur la base de démo tasktimer, Vite :5173).
const API_PORT = 3100;
const UI_PORT = 5174;
const TEST_MONGO_URI = 'mongodb://127.0.0.1:27017/tasktimer_test';

export default defineConfig({
  testDir: './e2e',
  outputDir: path.resolve(rootDir, '../.local/playwright-results'),
  fullyParallel: false,
  workers: 1,
  timeout: 20000,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${UI_PORT}`,
    browserName: 'chromium',
    channel: 'chrome',
    headless: true,
    screenshot: 'only-on-failure',
    actionTimeout: 5000,
    navigationTimeout: 10000
  },
  webServer: [
    {
      command: 'node src/index.js',
      cwd: backendDir,
      port: API_PORT,
      env: { ...process.env, PORT: String(API_PORT), MONGODB_URI: TEST_MONGO_URI },
      reuseExistingServer: false,
      timeout: 30000
    },
    {
      command: `npm run dev -- --port ${UI_PORT} --strictPort --host 127.0.0.1`,
      cwd: rootDir,
      port: UI_PORT,
      env: { ...process.env, VITE_API_TARGET: `http://127.0.0.1:${API_PORT}` },
      reuseExistingServer: false,
      timeout: 30000
    }
  ]
});
