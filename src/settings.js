export const STORAGE_KEY = "elsewhere-settings";

export const DEFAULT_SHORTCUTS = [
  { name: "Google", url: "https://www.google.com" },
  { name: "YouTube", url: "https://www.youtube.com" },
  { name: "GitHub", url: "https://github.com" },
  { name: "Reddit", url: "https://www.reddit.com" },
];

export const SKIES = ["dawn", "morning", "day", "evening", "night"];
export const SKY_MODES = ["auto", ...SKIES];

export const SEARCH_URLS = {
  google: "https://www.google.com/search?q=",
  duckduckgo: "https://duckduckgo.com/?q=",
  bing: "https://www.bing.com/search?q=",
};

export const SEARCH_ENGINES = [
  { value: "google", label: "Google" },
  { value: "duckduckgo", label: "DuckDuckGo" },
  { value: "bing", label: "Bing" },
];

export const INITIAL_SETTINGS = {
  sky: "auto",
  weatherEnabled: false,
  weatherAnimationEnabled: false,
  searchEngine: "google",
  shortcuts: DEFAULT_SHORTCUTS,
  calendarIds: null,
  note: "",
};

export function getDefaultSky(hour = new Date().getHours()) {
  if (hour >= 0 && hour < 5) return "dawn";
  if (hour >= 5 && hour < 10) return "morning";
  if (hour >= 10 && hour < 15) return "day";
  if (hour >= 15 && hour < 19) return "evening";
  return "night";
}

export function isAllowedUrl(value) {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

function normalizeCalendarIds(value) {
  if (value == null || !Array.isArray(value)) return null;
  return [
    ...new Set(
      value
        .filter(
          (calendarId) => typeof calendarId === "string" && calendarId.trim(),
        )
        .map((calendarId) => calendarId.trim()),
    ),
  ];
}

export function normalizeSettings(saved) {
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) saved = {};
  const shortcuts = Array.isArray(saved.shortcuts)
    ? saved.shortcuts
        .filter(
          (shortcut) =>
            shortcut &&
            typeof shortcut.name === "string" &&
            shortcut.name.trim().length > 0 &&
            typeof shortcut.url === "string" &&
            isAllowedUrl(shortcut.url),
        )
        .slice(0, 8)
    : DEFAULT_SHORTCUTS;

  return {
    sky: saved.sky === "auto" || SKIES.includes(saved.sky) ? saved.sky : "auto",
    weatherEnabled: saved.weatherEnabled === true,
    weatherAnimationEnabled: saved.weatherAnimationEnabled === true,
    searchEngine: Object.hasOwn(SEARCH_URLS, saved.searchEngine)
      ? saved.searchEngine
      : "google",
    shortcuts,
    calendarIds: normalizeCalendarIds(saved.calendarIds),
    note: typeof saved.note === "string" ? saved.note.slice(0, 500) : "",
  };
}

export async function readSettings() {
  const storage = globalThis.chrome?.storage?.local;
  if (storage) {
    const stored = await storage.get(STORAGE_KEY);
    return stored[STORAGE_KEY] ?? {};
  }

  const stored = localStorage.getItem(STORAGE_KEY);
  return stored ? JSON.parse(stored) : {};
}

export async function writeSettings(settings) {
  const storage = globalThis.chrome?.storage?.local;
  if (storage) {
    await storage.set({ [STORAGE_KEY]: settings });
    return;
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}
