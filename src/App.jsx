import { useEffect, useLayoutEffect, useRef, useState } from "react";

const STORAGE_KEY = "elsewhere-settings";
const DEFAULT_SHORTCUTS = [
  { name: "Google", url: "https://www.google.com" },
  { name: "YouTube", url: "https://www.youtube.com" },
  { name: "GitHub", url: "https://github.com" },
  { name: "Reddit", url: "https://www.reddit.com" },
];
const SKIES = ["morning", "day", "evening", "night"];
const SKY_MODES = ["auto", ...SKIES];
const SEARCH_URLS = {
  google: "https://www.google.com/search?q=",
  duckduckgo: "https://duckduckgo.com/?q=",
  bing: "https://www.bing.com/search?q=",
};
const SEARCH_ENGINES = [
  { value: "google", label: "Google" },
  { value: "duckduckgo", label: "DuckDuckGo" },
  { value: "bing", label: "Bing" },
];
const MONOGRAM_COLORS = ["#57786b", "#bb7557", "#687c9a", "#9b8052", "#657b75", "#8a6c85"];
const INITIAL_SETTINGS = {
  sky: "auto",
  searchEngine: "google",
  shortcuts: DEFAULT_SHORTCUTS,
  note: "",
};

function getDefaultSky(hour = new Date().getHours()) {
  if (hour < 6 || hour >= 20) return "night";
  if (hour < 11) return "morning";
  if (hour < 17) return "day";
  return "evening";
}

function isAllowedUrl(value) {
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

function normalizeSettings(saved) {
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) saved = {};
  const shortcuts = Array.isArray(saved.shortcuts)
    ? saved.shortcuts.filter(
        (shortcut) =>
          shortcut &&
          typeof shortcut.name === "string" &&
          shortcut.name.trim().length > 0 &&
          typeof shortcut.url === "string" &&
          isAllowedUrl(shortcut.url),
      ).slice(0, 8)
    : DEFAULT_SHORTCUTS;

  return {
    sky: saved.sky === "auto" || SKIES.includes(saved.sky) ? saved.sky : "auto",
    searchEngine: Object.hasOwn(SEARCH_URLS, saved.searchEngine)
      ? saved.searchEngine
      : "google",
    shortcuts,
    note: typeof saved.note === "string" ? saved.note.slice(0, 500) : "",
  };
}

async function readSettings() {
  const storage = globalThis.chrome?.storage?.local;
  if (storage) {
    const stored = await storage.get(STORAGE_KEY);
    return stored[STORAGE_KEY] ?? {};
  }

  const stored = localStorage.getItem(STORAGE_KEY);
  return stored ? JSON.parse(stored) : {};
}

async function writeSettings(settings) {
  const storage = globalThis.chrome?.storage?.local;
  if (storage) {
    await storage.set({ [STORAGE_KEY]: settings });
    return;
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

function getDateTime() {
  const now = new Date();
  return {
    date: new Intl.DateTimeFormat(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
    }).format(now),
    time: new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
    }).format(now),
    greeting:
      now.getHours() < 12
        ? "Good morning."
        : now.getHours() < 18
          ? "Good afternoon."
          : "Good evening.",
    hour: now.getHours(),
  };
}

function Landscape() {
  return (
    <div className="landscape" aria-hidden="true">
      <div className="sun" />
      <div className="cloud cloud-one" />
      <div className="cloud cloud-two" />
      <div className="distant-hill" />
      <div className="near-hill" />
      <div className="greenhouse">
        <div className="greenhouse-glass" />
        <div className="greenhouse-frame" />
        <div className="greenhouse-door" />
        <div className="greenhouse-plant" />
      </div>
      <div className="foreground" />
    </div>
  );
}

function SearchForm({ searchEngine, onSearchEngineChange, onSubmit, searchInputRef }) {
  const [isEngineMenuOpen, setIsEngineMenuOpen] = useState(false);
  const [activeEngineIndex, setActiveEngineIndex] = useState(0);
  const [engineMenuPlacement, setEngineMenuPlacement] = useState("above");
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const optionRefs = useRef([]);
  const selectedEngineIndex = Math.max(
    0,
    SEARCH_ENGINES.findIndex((engine) => engine.value === searchEngine),
  );
  const selectedEngine = SEARCH_ENGINES[selectedEngineIndex];

  useEffect(() => {
    if (isEngineMenuOpen) optionRefs.current[activeEngineIndex]?.focus();
  }, [activeEngineIndex, isEngineMenuOpen]);

  useLayoutEffect(() => {
    if (!isEngineMenuOpen) return;
    const triggerBounds = triggerRef.current?.getBoundingClientRect();
    const menuBounds = menuRef.current?.getBoundingClientRect();
    if (!triggerBounds || !menuBounds) return;

    const spaceAbove = triggerBounds.top;
    const spaceBelow = window.innerHeight - triggerBounds.bottom;
    setEngineMenuPlacement(
      spaceAbove >= menuBounds.height + 8 || spaceAbove >= spaceBelow ? "above" : "below",
    );
  }, [isEngineMenuOpen]);

  useEffect(() => {
    if (!isEngineMenuOpen) return undefined;

    function closeOnOutsidePointer(event) {
      if (triggerRef.current?.contains(event.target) || menuRef.current?.contains(event.target)) {
        return;
      }
      setIsEngineMenuOpen(false);
    }

    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [isEngineMenuOpen]);

  function openEngineMenu() {
    setActiveEngineIndex(selectedEngineIndex);
    setIsEngineMenuOpen(true);
  }

  function selectEngine(engine) {
    onSearchEngineChange(engine.value);
    setActiveEngineIndex(SEARCH_ENGINES.indexOf(engine));
    setIsEngineMenuOpen(false);
    triggerRef.current?.focus();
  }

  function handleTriggerKeyDown(event) {
    if (event.key === "Escape" && isEngineMenuOpen) {
      event.preventDefault();
      setIsEngineMenuOpen(false);
      return;
    }

    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
      event.preventDefault();
      openEngineMenu();
    }
  }

  function handleOptionKeyDown(event, index) {
    let nextIndex;
    if (event.key === "ArrowDown") nextIndex = (index + 1) % SEARCH_ENGINES.length;
    else if (event.key === "ArrowUp") nextIndex = (index - 1 + SEARCH_ENGINES.length) % SEARCH_ENGINES.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = SEARCH_ENGINES.length - 1;
    else if (event.key === "Escape") {
      event.preventDefault();
      setIsEngineMenuOpen(false);
      triggerRef.current?.focus();
      return;
    } else {
      return;
    }

    event.preventDefault();
    setActiveEngineIndex(nextIndex);
  }

  function closeMenuWhenFocusLeaves(event) {
    const nextTarget = event.relatedTarget;
    if (
      !triggerRef.current?.contains(nextTarget) &&
      !menuRef.current?.contains(nextTarget)
    ) {
      setIsEngineMenuOpen(false);
    }
  }

  return (
    <div className="search-widget" onBlurCapture={closeMenuWhenFocusLeaves}>
      <form className="search-form" onSubmit={onSubmit}>
        <label className="sr-only" htmlFor="search-input">Search the web</label>
        <span className="search-mark" aria-hidden="true" />
        <input
          id="search-input"
          ref={searchInputRef}
          name="q"
          type="search"
          placeholder="What are we looking for?"
          autoComplete="off"
          spellCheck="false"
          required
        />
        <div className="search-engine-picker">
          <button
            ref={triggerRef}
            className="search-engine-trigger"
            type="button"
            aria-label={`Search engine: ${selectedEngine.label}`}
            aria-haspopup="listbox"
            aria-expanded={isEngineMenuOpen}
            aria-controls={isEngineMenuOpen ? "search-engine-options" : undefined}
            onClick={() => {
              if (isEngineMenuOpen) setIsEngineMenuOpen(false);
              else openEngineMenu();
            }}
            onKeyDown={handleTriggerKeyDown}
          >
            <span>{selectedEngine.label}</span>
            <span className="search-engine-chevron" aria-hidden="true" />
          </button>
          {isEngineMenuOpen && (
            <div
              id="search-engine-options"
              ref={menuRef}
              className={`search-engine-menu search-engine-menu--${engineMenuPlacement}`}
              role="listbox"
              aria-label="Choose a search engine"
            >
              {SEARCH_ENGINES.map((engine, index) => {
                const isSelected = engine.value === searchEngine;
                return (
                  <button
                    key={engine.value}
                    ref={(element) => { optionRefs.current[index] = element; }}
                    className="search-engine-option"
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    tabIndex={index === activeEngineIndex ? 0 : -1}
                    onFocus={() => setActiveEngineIndex(index)}
                    onKeyDown={(event) => handleOptionKeyDown(event, index)}
                    onClick={() => selectEngine(engine)}
                  >
                    <span>{engine.label}</span>
                    <span className="search-engine-check" aria-hidden="true">
                      {isSelected ? "✓" : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <button className="search-submit" type="submit" aria-label="Search">
          <span aria-hidden="true">↗</span>
        </button>
      </form>
    </div>
  );
}

function Shortcut({ shortcut, index, editing, onRemove }) {
  const hostname = new URL(shortcut.url).hostname;
  return (
    <li className="shortcut">
      <a
        className="shortcut-link"
        href={shortcut.url}
        title={shortcut.url}
        aria-label={`${shortcut.name}, ${hostname}`}
      >
        <span
          className="shortcut-monogram"
          style={{ "--monogram": MONOGRAM_COLORS[index % MONOGRAM_COLORS.length] }}
          aria-hidden="true"
        >
          {shortcut.name.trim().charAt(0) || "?"}
        </span>
        <span>{shortcut.name}</span>
      </a>
      {editing && (
        <button
          className="remove-shortcut"
          type="button"
          aria-label={`Remove ${shortcut.name}`}
          onClick={onRemove}
        >
          ×
        </button>
      )}
    </li>
  );
}

function ShortcutDialog({ dialogRef, onAdd }) {
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");

  function close() {
    dialogRef.current?.close();
    setName("");
    setAddress("");
    setError("");
  }

  function submit(event) {
    event.preventDefault();
    const trimmedName = name.trim();
    const input = address.trim();
    let url;

    try {
      const candidate = /^[a-z][a-z\d+.-]*:/i.test(input) ? input : `https://${input}`;
      const parsed = new URL(candidate);
      if (!isAllowedUrl(parsed.href)) throw new Error("Unsupported address");
      url = parsed.href;
    } catch {
      setError("Enter a valid http or https address.");
      return;
    }

    if (!trimmedName) {
      setError("Give this shortcut a name.");
      return;
    }

    onAdd({ name: trimmedName, url });
    setName("");
    setAddress("");
    setError("");
    dialogRef.current?.close();
  }

  return (
    <dialog
      className="link-dialog"
      ref={dialogRef}
      aria-labelledby="dialog-title"
      onClick={(event) => {
        if (event.target === dialogRef.current) close();
      }}
    >
      <form onSubmit={submit}>
        <div className="dialog-heading">
          <div>
            <p className="dialog-kicker">A place you visit</p>
            <h2 id="dialog-title">Add a shortcut</h2>
          </div>
          <button className="dialog-close" type="button" aria-label="Close dialog" onClick={close}>
            ×
          </button>
        </div>
        <label htmlFor="link-name">Name</label>
        <input
          id="link-name"
          value={name}
          maxLength={24}
          autoComplete="off"
          required
          onChange={(event) => setName(event.target.value)}
        />
        <label htmlFor="link-url">Website address</label>
        <input
          id="link-url"
          value={address}
          type="text"
          inputMode="url"
          placeholder="example.com"
          autoComplete="url"
          required
          onChange={(event) => setAddress(event.target.value)}
        />
        <p className="dialog-error" role="alert">{error}</p>
        <button className="dialog-submit" type="submit">Add to my places</button>
      </form>
    </dialog>
  );
}

export default function App() {
  const [settings, setSettings] = useState(INITIAL_SETTINGS);
  const [storageReady, setStorageReady] = useState(false);
  const [clock, setClock] = useState(getDateTime);
  const [editingShortcuts, setEditingShortcuts] = useState(false);
  const [saveState, setSaveState] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const dialogRef = useRef(null);
  const searchInputRef = useRef(null);
  const lastSavedNote = useRef("");

  useEffect(() => {
    let active = true;
    readSettings()
      .then((saved) => {
        if (!active) return;
        const normalized = normalizeSettings(saved);
        lastSavedNote.current = normalized.note;
        setSettings(normalized);
        setStorageReady(true);
      })
      .catch((error) => {
        console.error("Could not load Elsewhere settings.", error);
        if (!active) return;
        setStatusMessage("Settings could not be loaded. Reload the tab to try again.");
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => setClock(getDateTime()), 30_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!storageReady) return undefined;
    const noteChanged = settings.note !== lastSavedNote.current;
    if (noteChanged) setSaveState("Saving...");

    const timer = window.setTimeout(async () => {
      try {
        await writeSettings(settings);
        if (noteChanged) {
          lastSavedNote.current = settings.note;
          setSaveState("Saved");
        }
      } catch (error) {
        console.error("Could not save Elsewhere settings.", error);
        setStatusMessage("Your changes could not be saved.");
        if (noteChanged) setSaveState("Not saved");
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [storageReady, settings]);

  useEffect(() => {
    function focusSearch(event) {
      if (
        event.key === "/" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)
      ) {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    }

    document.addEventListener("keydown", focusSearch);
    return () => document.removeEventListener("keydown", focusSearch);
  }, []);

  const effectiveSky = settings.sky === "auto" ? getDefaultSky(clock.hour) : settings.sky;

  function updateSettings(update) {
    setSettings((current) => ({ ...current, ...update }));
  }

  function submitSearch(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const query = String(formData.get("q") || "").trim();
    if (!query) return;
    const searchBase = SEARCH_URLS[settings.searchEngine] || SEARCH_URLS.google;
    window.location.assign(`${searchBase}${encodeURIComponent(query)}`);
  }

  function changeSky() {
    const currentIndex = SKY_MODES.indexOf(settings.sky);
    updateSettings({ sky: SKY_MODES[(currentIndex + 1) % SKY_MODES.length] });
  }

  function addShortcut(shortcut) {
    if (settings.shortcuts.length >= 8) {
      setStatusMessage("You can add up to eight shortcuts.");
      return;
    }
    updateSettings({ shortcuts: [...settings.shortcuts, shortcut] });
    setStatusMessage(`${shortcut.name} added to your places.`);
  }

  function removeShortcut(index) {
    const removed = settings.shortcuts[index];
    updateSettings({
      shortcuts: settings.shortcuts.filter((_, shortcutIndex) => shortcutIndex !== index),
    });
    setStatusMessage(`${removed.name} removed from your places.`);
  }

  const displayedSky = settings.sky === "auto" ? "Local time" : `${effectiveSky} sky`;
  const skyButtonLabel =
    settings.sky === "auto"
      ? `Change the sky. Following local time; current sky: ${effectiveSky}`
      : `Change the sky. Current sky: ${effectiveSky}`;

  return (
    <div className="app-shell" data-sky={effectiveSky}>
      <div className="paper-grain" aria-hidden="true" />
      <Landscape />
      <main className="page">
        <header className="topbar">
          <a className="wordmark" href="#" aria-label="Elsewhere home">
            <span className="wordmark-sun" aria-hidden="true" />
            <span>elsewhere</span>
          </a>
          <button
            className="sky-button"
            type="button"
            aria-label={skyButtonLabel}
            onClick={changeSky}
          >
            <span className="sky-button-icon" aria-hidden="true">✳</span>
            <span>{displayedSky}</span>
          </button>
        </header>

        <section className="welcome" aria-labelledby="greeting">
          <p className="date-line">{clock.date}</p>
          <h1 id="greeting">{clock.greeting}</h1>
          <p className="clock" aria-label="Current time">{clock.time}</p>
        </section>

        <section className="search-section" aria-label="Web search">
          <SearchForm
            searchEngine={settings.searchEngine}
            onSearchEngineChange={(searchEngine) => updateSettings({ searchEngine })}
            onSubmit={submitSearch}
            searchInputRef={searchInputRef}
          />
          <p className="search-hint"><kbd>/</kbd> to search</p>
        </section>

        <section className="links-section" aria-labelledby="links-heading">
          <div className="section-heading">
            <h2 id="links-heading">Your usual places</h2>
            <div className="link-actions">
              <button
                className="text-button"
                type="button"
                aria-pressed={editingShortcuts}
                onClick={() => setEditingShortcuts((editing) => !editing)}
              >
                {editingShortcuts ? "Done" : "Arrange"}
              </button>
              <button
                className="add-link"
                type="button"
                aria-label="Add a shortcut"
                title={settings.shortcuts.length >= 8 ? "You can add up to eight shortcuts" : undefined}
                disabled={settings.shortcuts.length >= 8}
                onClick={() => {
                  if (settings.shortcuts.length >= 8) return;
                  dialogRef.current?.showModal();
                }}
              >
                +
              </button>
            </div>
          </div>
          <ul className={`shortcut-list${editingShortcuts ? " is-editing" : ""}`} aria-live="polite">
            {settings.shortcuts.map((shortcut, index) => (
              <Shortcut
                key={`${shortcut.url}-${index}`}
                shortcut={shortcut}
                index={index}
                editing={editingShortcuts}
                onRemove={() => removeShortcut(index)}
              />
            ))}
          </ul>
          {settings.shortcuts.length === 0 && (
            <p className="empty-shortcuts">Nothing saved yet. Add a place you visit often.</p>
          )}
        </section>

        <section className="note-section" aria-labelledby="note-heading">
          <div className="note-title">
            <span className="note-spark" aria-hidden="true">✳</span>
            <h2 id="note-heading">A note for later</h2>
            <span className="save-state" aria-live="polite">{saveState}</span>
          </div>
          <label className="sr-only" htmlFor="note-input">Write a note to yourself</label>
          <textarea
            id="note-input"
            rows="2"
            maxLength="500"
            placeholder="The thing you don't want to forget..."
            value={settings.note}
            onChange={(event) => updateSettings({ note: event.target.value })}
          />
        </section>

        <footer className="footer">
          <span>A small place to begin again.</span>
          <span className="footer-status" role="status" aria-live="polite">{statusMessage}</span>
          <span className="footer-stamp">made for the in-between</span>
        </footer>
      </main>
      <ShortcutDialog dialogRef={dialogRef} onAdd={addShortcut} />
    </div>
  );
}
