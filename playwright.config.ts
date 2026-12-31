import { defineConfig, devices } from "@playwright/test";
import {existsSync} from 'node:fs';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const realGoogle = process.env.THRIFTLY_REAL_GOOGLE_MAPS === "1";
const browserKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
if (realGoogle && !browserKey) {
  throw new Error("Real Google acceptance requires the restricted browser key");
}

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: "https://127.0.0.1:3107",
    geolocation: { latitude: 32.84, longitude: -117.27 },
    permissions: ["geolocation"],
    trace: "retain-on-failure",
    ignoreHTTPSErrors: true, // Only the generated local test certificate.
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    {
      name: "mobile",
      // Pixel 7 is a Chromium device (mobile viewport + touch) — avoids needing WebKit.
      use: { ...devices["Pixel 7"] },
    },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "safari", use: { ...devices["Desktop Safari"] } },
    { name: "iphone", use: { ...devices["iPhone 13"] } },
  ],
  webServer: {
    env: {
      // The committed stores with made-up ratings, so a run never depends on the private database.
      THRIFTLY_SAMPLE: "1",
      NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: realGoogle ? browserKey! : "deterministic-google-test-key",
    },
    // Use an isolated port and always launch this checkout’s production build.
    command: "npm run build -- --webpack && node scripts/test-server.mjs",
    url: "https://127.0.0.1:3107",
    reuseExistingServer: false,
    ignoreHTTPSErrors: true,
    timeout: 600_000,
  },
});
