<p align="center"><img src="assets/icon-256.png" alt="" width="96"></p>

# whyEXT

Multi-extension monorepo for cross-browser extensions.

## About

whyEXT is a local-first, privacy-first monorepo for browser extensions.
Each extension is developed as an independent module under `extensions/<name>`,
with shared build tooling in one repository.

Design goals:

- Ship focused utilities that solve one job well
- Keep permissions minimal and behavior transparent
- Support both Chrome-based browsers and Firefox from the same codebase

## Extensions

| Extension | What it does | Status |
|---|---|---|
| [`dockdeck`](extensions/dockdeck/) | DockDeck for Instagram: video dock, one-click media download, open in new tab, carousel gallery with ZIP download | Active |
| [`image-quick-save`](extensions/image-quick-save/) | Save an image from a hover button | Maintained |
| [`dark-mode`](extensions/dark-mode/) | Per-site dark mode toggle | No longer maintained |
| [`youtube-subbar`](extensions/youtube-subbar/) | Horizontal subscriptions bar on YouTube | No longer maintained |

Each extension has its own README and privacy notice in `extensions/<name>/`.

## Build

### DockDeck

DockDeck has its own build (WXT) and needs Node.js 24 (`extensions/dockdeck/.node-version`).

```bash
cd extensions/dockdeck
npm ci
npm run build:chrome   # .output/chrome-mv3
npm run build          # .output/firefox-mv3
```

### Other extensions

```bash
npm ci
npm run build
```

Per-extension commands follow the pattern `npm run build:<name>`,
`npm run build:<name>:chrome` and `npm run build:<name>:firefox`.
Output goes to `extensions/<name>/dist/chrome` and `extensions/<name>/dist/firefox`.

### Load in Chrome / Brave / Edge

1. Open `chrome://extensions`
2. Enable Developer mode
3. Click "Load unpacked"
4. Select the build folder: `extensions/dockdeck/.output/chrome-mv3` or `extensions/<name>/dist/chrome`

### Load in Firefox

1. Open `about:debugging#/runtime/this-firefox`
2. Click "Load Temporary Add-on..."
3. Select the manifest: `extensions/dockdeck/.output/firefox-mv3/manifest.json` or `extensions/<name>/dist/firefox/manifest.json`

## More

- Changes: `CHANGELOG.md`
- Security: `SECURITY.md`
- Disclaimer: `DISCLAIMER.md`
- License: `LICENSE`
