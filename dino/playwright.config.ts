import { defineConfig } from "@playwright/test";
const url = "http://127.0.0.1:4329";
export default defineConfig({
  testDir: ".",
  testMatch: "standalone.spec.ts",
  use: {
    baseURL: url,
    reducedMotion: "reduce",
    launchOptions: { args: ["--enable-unsafe-swiftshader", "--mute-audio"] },
  },
  webServer: {
    command:
      "python3 -m http.server 4329 --bind 127.0.0.1 --directory ../dino-site/dist",
    url,
  },
});
