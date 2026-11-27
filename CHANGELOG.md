# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- `dark-mode`: per-site dark mode toggle for Chrome and Firefox.
- `dockdeck`: video dock, media download, open in new tab and carousel gallery with ZIP download on Instagram.
- `image-quick-save`: save an image by hovering over it.
- `youtube-subbar`: horizontal subscriptions bar on YouTube.
- One build command for every extension and both browsers.

### Fixed

- Firefox: extensions load with a background script and declare that they collect no data (Firefox 140+, Android 142+).
- `image-quick-save`: hovering over text inside a page no longer throws.
- `dockdeck`: downloads and new tabs accept only Instagram media addresses over https.
