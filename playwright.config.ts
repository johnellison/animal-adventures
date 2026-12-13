import { defineConfig } from "@playwright/test";
const local = "http://127.0.0.1:4318";
export default defineConfig({
  timeout: 60_000,
  // Avoid competing software WebGL renderers on the shared Linux runner.
  workers: process.env.CI ? 1 : undefined,
  use: {
    baseURL: process.env.GAME_URL || local,
    viewport: { width: 1280, height: 720 },
    reducedMotion: "reduce",
  },
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        launchOptions: { args: ["--enable-unsafe-swiftshader"] },
      },
    },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: process.env.GAME_URL
    ? undefined
    : {
        command:
          "python3 -m http.server 4318 --bind 127.0.0.1 --directory dist",
        url: local,
      },
});
