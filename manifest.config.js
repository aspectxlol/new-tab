import { defineManifest } from "@crxjs/vite-plugin";

export default defineManifest({
  manifest_version: 3,
  name: "Elsewhere",
  version: "1.0.0",
  description: "A little paper-cut landscape for your new tab.",
  permissions: ["storage"],
  chrome_url_overrides: {
    newtab: "index.html",
  },
});
