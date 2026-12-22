# Elsewhere

Elsewhere is a Chrome new-tab extension built with React, Vite, and CRXJS. It replaces the default new tab with a time-aware paper-cut landscape, web search, editable shortcuts, and a note that stays on your device.

## Install in Chrome

1. Download or clone this repository.
2. Run `npm install`, then `npm run build`.
3. Open `chrome://extensions`.
4. Turn on **Developer mode**.
5. Choose **Load unpacked** and select the `dist` folder.
6. Open a new tab to see Elsewhere.

For development, run `npm run dev`, then choose **Load unpacked** on the generated `dist` folder. CRXJS provides Vite hot reload while it is running.

The extension uses Chrome's local storage for preferences, shortcuts, and your note. It does not need an account or send that data anywhere. Search queries go to the search engine selected beside the search field.

## Use

- Choose **Change the sky** to cycle through four color scenes and return to **Local time** mode.
- Select **Arrange** to remove shortcuts, or use **+** to add one. Shortcuts support up to eight HTTP or HTTPS addresses.
- Write in **A note for later** to save a short note automatically.
- Choose Google, DuckDuckGo, or Bing from the search field.
- Press `/` to focus the search field.
