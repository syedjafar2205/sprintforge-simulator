export default {
  testDir: ".",
  testMatch: /.*\.spec\.ts/,
  timeout: 60000,
  expect: {
    timeout: 15000,
  },
  use: {
    baseURL: "http://localhost:3000",
    headless: true,
  },
  webServer: {
    command: "npm run start",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 90000,
    env: {
      ROLELOOP_E2E_LOCAL_MAILBOX: "1",
    },
  },
};
