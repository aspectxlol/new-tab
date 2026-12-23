import { crx } from "@crxjs/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import manifest from "./manifest.config.js";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const calendarClientId = env.GOOGLE_OAUTH_CLIENT_ID?.trim();

  if (
    calendarClientId &&
    !/^[\w-]+\.apps\.googleusercontent\.com$/.test(calendarClientId)
  ) {
    throw new Error(
      "GOOGLE_OAUTH_CLIENT_ID must be a Google OAuth client ID.",
    );
  }

  return {
    plugins: [react(), crx({ manifest: manifest(calendarClientId) })],
  };
});
