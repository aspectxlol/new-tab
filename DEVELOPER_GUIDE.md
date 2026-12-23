# Elsewhere — Developer Guide

Setup, development, testing, and Google integration details for the Elsewhere Chrome new-tab extension (React, Vite, and CRXJS).

For a quick overview of what Elsewhere is, see [README.md](README.md).

## Install & Run Locally

1. Download or clone this repository.
2. Run `npm install`, then `npm run build`.
3. Open `chrome://extensions`.
4. Turn on **Developer mode**.
5. Choose **Load unpacked** and select the `dist` folder.
6. Open a new tab to see Elsewhere.

For active development, run `npm run dev`, then load the generated `dist` folder in `chrome://extensions`. CRXJS provides Vite hot reload while the dev server is running.

### Scripts

- `npm run dev` — start Vite dev server with CRXJS for unpacked extension hot reload.
- `npm run build` — build the production extension into `dist/`.
- `npm run preview` — preview the built web app locally.
- `npm test` — run unit tests via Node's built-in test runner (`node --test`).

## Enable Google Calendar and Tasks

Google Calendar and Tasks are opt-in and read-only. To enable them:

1. In Google Cloud Console, create or select a project, enable the **Google Calendar API** and **Google Tasks API**, and configure the OAuth consent screen with Calendar List read-only, Events read-only, and Tasks read-only scopes.
2. Load the built `dist` folder once through `chrome://extensions` and copy its extension ID.
3. Create an OAuth client ID with application type **Chrome Extension**, using that extension ID.
4. Copy `.env.example` to `.env.local` and set `GOOGLE_OAUTH_CLIENT_ID` to the client ID.
5. Run `npm run build` again and reload the unpacked extension; approve the updated Calendar and Tasks read-only scopes when prompted.
6. Open a new tab and choose **Connect Google Calendar** or **Connect Google Tasks**.

### Data & Caching Behavior

- **Calendars & Events**: Lists available Google calendars. Initially follows which calendars are selected in Google Calendar; use the **Calendars** menu to choose what appears in the agenda. Your selection is saved with your local preferences and does not modify Google Calendar settings. Requests up to five upcoming events across selected calendars.
- **Tasks**: Shows up to five incomplete tasks across up to 20 task lists; use **Open Tasks** to view everything in Google Tasks.
- **Auth & Privacy**: Google access is read-only; access tokens are managed by Chrome, and calendar and task results are cached in memory for five minutes (not persisted to storage). Choosing **Disconnect** clears the extension's cached Google auth tokens. Without an OAuth client ID, the rest of Elsewhere remains usable and both widgets show setup instructions.
- **Local Storage**: Preferences (sky mode, search engine, shortcuts, selected calendar IDs) and your note are stored in Chrome's local storage (`elsewhere-settings`). Nothing is sent to any Elsewhere server. Search queries go directly to the selected search engine.

## Project Structure

- `src/App.jsx` — main layout, live clock/greeting, scrolled navbar, sky switcher, shortcuts, and note persistence.
- `src/settings.js` — default settings, sky schedule, search engines, and storage helpers.
- `src/googleAuth.js`, `src/calendar.js`, `src/tasks.js` — Chrome Identity auth plus read-only Google Calendar and Tasks API clients with 5-minute in-memory caching.
- `src/components/` — landscape backdrop, search form, shortcut pills/dialog, and Calendar/Tasks widgets.
- `styles.css` — design tokens, four sky themes (`morning`, `day`, `evening`, `night`), and responsive styles.
- `manifest.config.js` — Manifest V3 configuration (adds Google permissions only when `GOOGLE_OAUTH_CLIENT_ID` is set).
- `tests/` — unit tests for settings, manifest generation, calendar, and tasks logic.
