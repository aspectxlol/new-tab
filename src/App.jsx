import { useEffect, useRef, useState } from "react";
import CalendarWidget from "./components/CalendarWidget";
import Landscape from "./components/Landscape";
import SearchForm from "./components/SearchForm";
import Shortcut from "./components/Shortcut";
import ShortcutDialog from "./components/ShortcutDialog";
import TasksWidget from "./components/TasksWidget";
import WeatherControl from "./components/WeatherControl";
import {
  getDefaultSky,
  INITIAL_SETTINGS,
  readSettings,
  normalizeSettings,
  SEARCH_URLS,
  SKY_MODES,
  writeSettings,
} from "./settings";

function getDateTime() {
  const now = new Date();
  const hour = now.getHours();

  let greeting = "Good night.";
  if (hour < 5) {
    greeting = "Good early morning.";
  } else if (hour < 10) {
    greeting = "Good morning.";
  } else if (hour < 15) {
    greeting = "Good day.";
  } else if (hour < 19) {
    greeting = "Good afternoon.";
  }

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
    greeting,
    hour,
  };
}

export default function App() {
  const [settings, setSettings] = useState(INITIAL_SETTINGS);
  const [googleAuthRevision, setGoogleAuthRevision] = useState(0);
  const [storageReady, setStorageReady] = useState(false);
  const [settingsLoadFailed, setSettingsLoadFailed] = useState(false);
  const [clock, setClock] = useState(getDateTime);
  const [weather, setWeather] = useState(null);
  const [editingShortcuts, setEditingShortcuts] = useState(false);
  const [saveState, setSaveState] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [isScrolled, setIsScrolled] = useState(false);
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
        setSettingsLoadFailed(true);
        setStatusMessage(
          "Settings could not be loaded. Reload the tab to try again.",
        );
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
    function handleScroll() {
      const scrollTop = Math.max(
        window.scrollY,
        document.documentElement.scrollTop,
        document.body.scrollTop,
      );
      setIsScrolled(scrollTop > 24);
    }
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    document.addEventListener("scroll", handleScroll, {
      passive: true,
      capture: true,
    });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      document.removeEventListener("scroll", handleScroll, { capture: true });
    };
  }, []);

  useEffect(() => {
    if (!storageReady) return undefined;
    const noteChanged = settings.note !== lastSavedNote.current;
    if (noteChanged) setSaveState("Saving…");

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
        !["INPUT", "TEXTAREA", "SELECT"].includes(
          document.activeElement?.tagName,
        )
      ) {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    document.addEventListener("keydown", focusSearch);
    return () => document.removeEventListener("keydown", focusSearch);
  }, []);

  const effectiveSky =
    settings.sky === "auto" ? getDefaultSky(clock.hour) : settings.sky;

  useEffect(() => {
    const themeColor = getComputedStyle(document.documentElement)
      .getPropertyValue(effectiveSky === "night" ? "--sky-top" : "--page")
      .trim();
    const appShell = document.querySelector(".app-shell");
    const resolvedPage = appShell
      ? getComputedStyle(appShell).getPropertyValue("--page").trim()
      : themeColor;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta && resolvedPage) meta.setAttribute("content", resolvedPage);
  }, [effectiveSky]);

  function updateSettings(update) {
    setSettings((current) => ({ ...current, ...update }));
  }

  function notifyGoogleAuthChange() {
    setGoogleAuthRevision((revision) => revision + 1);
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
      shortcuts: settings.shortcuts.filter(
        (_, shortcutIndex) => shortcutIndex !== index,
      ),
    });
    setStatusMessage(`${removed.name} removed from your places.`);
  }

  const displayedSky =
    settings.sky === "auto" ? "Local time" : `${effectiveSky} sky`;
  const skyButtonLabel =
    settings.sky === "auto"
      ? `Change the sky. Following local time; current sky: ${effectiveSky}`
      : `Change the sky. Current sky: ${effectiveSky}`;

  return (
    <div
      className="app-shell"
      data-sky={effectiveSky}
      data-weather={weather?.condition ?? "unknown"}
    >
      <div className="paper-grain" aria-hidden="true" />
      <Landscape
        condition={weather?.condition ?? "unknown"}
        animationEnabled={settings.weatherAnimationEnabled && Boolean(weather)}
      />
      <div className={`topbar-shell${isScrolled ? " is-stuck" : ""}`}>
        <div className="topbar-bar">
          <header className="topbar">
            <div className="wordmark" translate="no">
              <span className="wordmark-sun" aria-hidden="true" />
              <span>elsewhere</span>
            </div>
            <div className="topbar-center" aria-hidden="true">
              <span className="topbar-greeting">{clock.greeting}</span>
              <span className="topbar-time">{clock.time}</span>
            </div>
            <div className="topbar-actions">
              <WeatherControl
                animationEnabled={settings.weatherAnimationEnabled}
                weatherEnabled={settings.weatherEnabled}
                onAnimationChange={(weatherAnimationEnabled) =>
                  updateSettings({ weatherAnimationEnabled })
                }
                onWeatherEnabledChange={(weatherEnabled) =>
                  updateSettings({ weatherEnabled })
                }
                onWeatherChange={setWeather}
              />
              <button
                className="sky-button"
                type="button"
                aria-label={skyButtonLabel}
                onClick={changeSky}
              >
                <span className="sky-button-icon" aria-hidden="true">
                  ✳
                </span>
                <span className="sky-button-label">{displayedSky}</span>
              </button>
            </div>
          </header>
        </div>
      </div>
      <main className="page">
        <div className="dashboard">
          <section className="welcome" aria-labelledby="greeting">
            <p className="date-line">{clock.date}</p>
            <h1 id="greeting">{clock.greeting}</h1>
            <p className="clock" aria-label="Current time">
              {clock.time}
            </p>
          </section>

          <section className="search-section" aria-label="Web search">
            <SearchForm
              searchEngine={settings.searchEngine}
              onSearchEngineChange={(searchEngine) =>
                updateSettings({ searchEngine })
              }
              onSubmit={submitSearch}
              searchInputRef={searchInputRef}
            />
            <p className="search-hint">
              <kbd>/</kbd> to search
            </p>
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
                  title={
                    settings.shortcuts.length >= 8
                      ? "You can add up to eight shortcuts"
                      : undefined
                  }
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
            <ul
              className={`shortcut-list${editingShortcuts ? " is-editing" : ""}`}
              aria-live="polite"
            >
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
              <p className="empty-shortcuts">
                Nothing saved yet. Add a place you visit often.
              </p>
            )}
          </section>

          <div className="planning-row">
            <CalendarWidget
              calendarIds={settings.calendarIds}
              onCalendarIdsChange={(calendarIds) =>
                updateSettings({ calendarIds })
              }
              settingsReady={storageReady}
              settingsLoadFailed={settingsLoadFailed}
              authRevision={googleAuthRevision}
              onAuthChange={notifyGoogleAuthChange}
            />
            <TasksWidget
              authRevision={googleAuthRevision}
              onAuthChange={notifyGoogleAuthChange}
            />
          </div>

          <section className="note-section" aria-labelledby="note-heading">
            <div className="note-title">
              <span className="note-spark" aria-hidden="true">
                ✳
              </span>
              <h2 id="note-heading">A note for later</h2>
              <span className="save-state" aria-live="polite">
                {saveState}
              </span>
            </div>
            <label className="sr-only" htmlFor="note-input">
              Write a note to yourself
            </label>
            <textarea
              id="note-input"
              rows="3"
              maxLength="500"
              placeholder="The thing you don’t want to forget…"
              value={settings.note}
              onChange={(event) => updateSettings({ note: event.target.value })}
            />
          </section>
        </div>

        <footer className="footer">
          <span>A small place to begin again.</span>
          <span className="footer-status" role="status" aria-live="polite">
            {statusMessage}
          </span>
          <span className="footer-stamp">made for the in-between</span>
        </footer>
      </main>
      <ShortcutDialog dialogRef={dialogRef} onAdd={addShortcut} />
    </div>
  );
}
