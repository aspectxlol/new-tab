import { defineManifest } from "@crxjs/vite-plugin";

export default function createManifest(calendarClientId) {
  const googleConfigured = Boolean(calendarClientId);

  return defineManifest({
    manifest_version: 3,
    name: "Elsewhere",
    version: "1.0.0",
    description: "A little paper-cut landscape for your new tab.",
    permissions: [
      "storage",
      ...(googleConfigured ? ["identity"] : []),
    ],
    host_permissions: [
      ...(googleConfigured
        ? ["https://www.googleapis.com/*", "https://tasks.googleapis.com/*"]
        : []),
      "https://api.open-meteo.com/*",
    ],
    ...(googleConfigured && {
      oauth2: {
        client_id: calendarClientId,
        scopes: [
          "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
          "https://www.googleapis.com/auth/calendar.events.readonly",
          "https://www.googleapis.com/auth/tasks.readonly",
        ],
      },
    }),
    chrome_url_overrides: {
      newtab: "index.html",
    },
  });
}
