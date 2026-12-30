const { defineConfig } = require('@playwright/test');
const { randomBytes } = require('node:crypto');

const staging = process.env.RIYALOG_STAGING === '1';
const baseURL = staging ? 'https://stag.riyalog.com' : 'http://localhost:19645';
// Staging is behind Cloudflare Access. This file holds the cookies of an owner's sign-in, see README.md.
const storageState = process.env.RIYALOG_STAGING_STATE;
if (staging && !storageState) throw Error('Set RIYALOG_STAGING_STATE to a saved Access sign-in');
const db = process.env.QA_DATABASE_URL;
if (!staging && !/^postgresql:\/\/[^/]+@127\.0\.0\.1:\d+\/riyalog_test$/.test(db || '')) {
  throw Error('QA_DATABASE_URL must point at the disposable loopback database riyalog_test');
}

module.exports = defineConfig({
  testMatch: '**/*.spec.js',
  timeout: 90000,
  workers: 1,
  expect: { timeout: 15000 },
  use: {
    baseURL, screenshot: 'only-on-failure', ...(staging ? { storageState } : {}),
    launchOptions: { ignoreDefaultArgs: ['--disable-popup-blocking'] },
  },
  projects: [1440, 390].map(width => ({
    name: 'chrome-' + width,
    use: { channel: process.env.QA_CHROME || 'chromium', viewport: { width, height: 900 } },
  })),
  webServer: staging ? undefined : [
    {
      cwd: '../autocare-be',
      command: 'node_modules/.bin/prisma migrate deploy && node -r ts-node/register/transpile-only ../qa/start-api.cjs',
      port: 19644,
      env: {
        DATABASE_URL: db, DATABASE_URL_UNPOOLED: db, DOTENV_CONFIG_PATH: '/dev/null',
        RIYALOG_LITE_STAGE: '1',
        RIYALOG_LITE_SIMULATION: '1',
        PAYHERE_SANDBOX_MERCHANT_ID: process.env.QA_SIMULATE ? '' : 'local-fixture',
        PAYHERE_SANDBOX_MERCHANT_SECRET: process.env.QA_SIMULATE ? '' : 'temporary-local-test-key',
        JWT_SECRET: randomBytes(32).toString('hex'), CORS_ORIGINS: baseURL,
      },
    },
    {
      cwd: '../autocare-fe',
      command: 'node_modules/.bin/expo start --web --localhost --port 19645',
      url: baseURL, timeout: 180000,
      env: { CI: '1', EXPO_NO_DOTENV: '1', EXPO_OFFLINE: '1', EXPO_PUBLIC_PLANS_PREVIEW: '1', EXPO_PUBLIC_LITE_SANDBOX: '1',
        EXPO_PUBLIC_API_URL: 'http://127.0.0.1:19644/api' },
    },
  ],
});
