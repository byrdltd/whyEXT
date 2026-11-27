# DockDeck for Instagram

Chrome and Firefox (and Zen Browser) Manifest V3 extension that brings a unified **Media Dock**, **minimal video timeline**, **one-click download / open in new tab**, and a **Carousel Gallery modal with batch ZIP download** to Instagram.

## Features

- **Carousel Gallery (Deck):** Open all slides (photos + videos) of any carousel post in a single Shadow DOM gallery modal without swiping one by one. Includes photo/video filters, multi-select, single or batch **ZIP download**, and an in-modal lightbox with a thumbnail strip.
- **Minimal Video Dock & Timeline:** Clean top-right glass dock (`Play/Pause`, `Mute + Volume slider`, `0.5x–2x Speed`, `Gallery`, `Open in New Tab`, `Download`) paired with a non-intrusive `3px` bottom edge scrubber and floating time bubble.
- **High-Resolution Media:** Resolves the highest-resolution direct CDN photo and MP4 video URLs across Feed, Reels, Posts, Carousels, and Stories.
- **Keyboard Shortcuts:** `← / →` seek 5s, `M` mute/unmute, `G` open carousel gallery, `D` download active media (disabled while typing).
- **Localized & Theme-Aware:** Built-in English (`en`) and Turkish (`tr`) locales, dark/light popup theme support.

## Privacy Policy

**DockDeck collects zero data.**

- No analytics, telemetry, tracking, or external servers are used.
- All media resolution and ZIP packaging happen strictly locally inside your browser.
- Preferences (toggles, saved volume/speed) are stored locally via `browser.storage.local`.
- Permissions are scoped strictly to `instagram.com`, `cdninstagram.com`, `fbcdn.net`, `downloads`, and `storage`.

## Build & Verify (AMO Reviewers)

Requirements: Node.js `24.x` (see `.node-version`).

```bash
npm ci
npm test
npm run typecheck
npm run build
npm run lint:amo
```

Production build output: `.output/firefox-mv3`

To generate AMO submission packages (extension zip + source zip):

```bash
npm run zip
```
