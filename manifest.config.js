import { defineManifest } from "@crxjs/vite-plugin";

export default function createManifest(calendarClientId) {
  const calendarConfigured = Boolean(calendarClientId);

  return defineManifest({
    manifest_version: 3,
    name: "Elsewhere",
    version: "1.0.0",
    description: "A little paper-cut landscape for your new tab.",
    permissions: [
      "storage",
      ...(calendarConfigured ? ["identity"] : []),
    ],
    ...(calendarConfigured && {
      host_permissions: ["https://www.googleapis.com/*"],
      oauth2: {
        client_id: calendarClientId,
        scopes: [
          "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
          "https://www.googleapis.com/auth/calendar.events.readonly",
        ],
      },
    }),
    chrome_url_overrides: {
      newtab: "index.html",
    },
  });
}
