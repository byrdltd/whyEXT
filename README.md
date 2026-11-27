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

- `extensions/dark-mode`: simple per-domain dark mode toggle
- `extensions/dockdeck`: video dock, media download and carousel gallery for Instagram (own WXT build, see its README)
- `extensions/image-quick-save`: hover-to-save images quickly
- `extensions/youtube-subbar`: enhanced horizontal subscriptions bar for YouTube

Each extension has its own README and privacy notice in `extensions/<name>/`.

## Build

```bash
npm ci
npm run build
```

Per-extension commands:

```bash
npm run build:dark-mode
npm run build:dark-mode:chrome
npm run build:dark-mode:firefox
npm run build:image-quick-save
npm run build:image-quick-save:chrome
npm run build:image-quick-save:firefox
npm run build:youtube-subbar
npm run build:youtube-subbar:chrome
npm run build:youtube-subbar:firefox
```

### Load in Chrome / Brave / Edge

1. Open `chrome://extensions`
2. Enable Developer mode
3. Click "Load unpacked"
4. Select one extension folder:
   - `extensions/dark-mode/dist/chrome`
   - `extensions/image-quick-save/dist/chrome`
   - `extensions/youtube-subbar/dist/chrome`

### Load in Firefox

1. Open `about:debugging#/runtime/this-firefox`
2. Click "Load Temporary Add-on..."
3. Select one extension manifest:
   - `extensions/dark-mode/dist/firefox/manifest.json`
   - `extensions/image-quick-save/dist/firefox/manifest.json`
   - `extensions/youtube-subbar/dist/firefox/manifest.json`

## More

- Changes: `CHANGELOG.md`
- Security: `SECURITY.md`
- Disclaimer: `DISCLAIMER.md`
- License: `LICENSE`
