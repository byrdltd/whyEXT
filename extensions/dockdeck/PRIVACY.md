# DockDeck for Instagram Privacy Policy

Last updated: 2026-11-27

`DockDeck for Instagram` is a local-first browser extension. It adds a video dock, media download, open-in-new-tab and a carousel gallery to `instagram.com`.

## Data collection

- We do not collect personal data.
- We do not collect browsing history.
- We do not collect account credentials.
- We do not run analytics, telemetry or tracking scripts.

## How the extension works on Instagram

- The extension runs only on `www.instagram.com`.
- To find the full-resolution media of a post, it reads the media information Instagram already sends to your browser while you use the site, and when needed it requests the post page from `www.instagram.com` itself.
- Media files are fetched from Instagram's own servers (`cdninstagram.com`, `fbcdn.net`) only when you choose to download them or open the gallery.
- This information is processed in your browser and is not sent anywhere else.

## Data storage

- The extension stores only its own settings (for example, which controls are shown, saved volume and playback speed).
- Settings are stored locally in the browser profile via the extension storage API.
- Nothing is sent to external servers. The extension has no server of its own.

## Data sharing

- We do not sell user data.
- We do not share user data with third parties.

## Downloads

- Downloads start only when you click a download button or use the download shortcut.
- ZIP files for carousel downloads are built locally in your browser.
- Files are saved with the browser downloads API.

## Permissions

- `downloads`: save the media you choose.
- `storage`: keep the extension settings.
- Host access to `www.instagram.com`, `*.cdninstagram.com` and `*.fbcdn.net`: read post media information and fetch the media files.

## Remote code

- The extension does not execute remote JavaScript or WebAssembly.
- Runtime behavior is provided by packaged extension code.

## Contact

For support or questions, open an issue:

https://github.com/byrdltd/whyEXT/issues
