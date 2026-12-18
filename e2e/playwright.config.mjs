export default {
  testDir: ".",
  testMatch: /.*\.spec\.ts/,
  workers: 2,
  timeout: 60000,
  expect: {
    timeout: 15000,
  },
  use: {
    baseURL: "http://localhost:3122",
    headless: true,
  },
  webServer: {
    command:
      "node -e \"try{require('fs').rmSync('../.data/e2e-roleloop-db.json',{force:true})}catch{}\" && npm run start -- -p 3122",
    url: "http://localhost:3122",
    reuseExistingServer: false,
    timeout: 90000,
    env: {
      ROLELOOP_E2E_LOCAL_MAILBOX: "1",
      DATABASE_URL: "",
      ROLELOOP_DB_FILE: ".data/e2e-roleloop-db.json",
      SUPERADMIN_KEY: "e2e-superadmin-test-key",
    },
  },
};
