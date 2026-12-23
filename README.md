# Elsewhere

Elsewhere is a Chrome new-tab extension built with React, Vite, and CRXJS. It replaces the default new tab with a time-aware paper-cut landscape, web search, editable shortcuts, a read-only Google Calendar agenda, and a note that stays on your device.

## Install in Chrome

1. Download or clone this repository.
2. Run `npm install`, then `npm run build`.
3. Open `chrome://extensions`.
4. Turn on **Developer mode**.
5. Choose **Load unpacked** and select the `dist` folder.
6. Open a new tab to see Elsewhere.

For development, run `npm run dev`, then choose **Load unpacked** on the generated `dist` folder. CRXJS provides Vite hot reload while it is running.

### Enable Google Calendar

Calendar is opt-in and read-only. To enable it:

1. In Google Cloud Console, create/select a project, enable the **Google Calendar API**, and configure the OAuth consent screen.
2. Load the built `dist` folder once through `chrome://extensions` and copy its extension ID.
3. Create an OAuth client ID with application type **Chrome Extension**, using that extension ID.
4. Copy `.env.example` to `.env.local` and set `GOOGLE_OAUTH_CLIENT_ID` to the client ID.
5. Run `npm run build` again and reload the unpacked extension.
6. Open a new tab and choose **Connect Google Calendar**.

The agenda requests only the primary calendar's upcoming event details, up to five at a time, using Google's owned-calendar read-only scope. Access tokens are managed by Chrome; Elsewhere does not save the token or event data. Choosing **Disconnect** clears the extension's cached Google auth tokens. Without an OAuth client ID, the rest of Elsewhere remains usable and the calendar widget shows setup instructions.

The extension uses Chrome's local storage for preferences, shortcuts, and your note. It does not send those settings anywhere. Search queries go to the search engine selected beside the search field.

## Use

- Choose **Change the sky** to cycle through four color scenes and return to **Local time** mode.
- Select **Arrange** to remove shortcuts, or use **+** to add one. Shortcuts support up to eight HTTP or HTTPS addresses.
- Write in **A note for later** to save a short note automatically.
- Choose Google, DuckDuckGo, or Bing from the search field.
- Press `/` to focus the search field.
