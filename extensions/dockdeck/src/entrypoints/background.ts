import { t } from '@/lib/i18n';
import type { RuntimeRequest, RuntimeResponse } from '@/lib/types';
import { buildZipArchive, type ZipEntryInput } from '@/lib/zip-builder';

function isAllowedMediaUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizeFilename(name: string): string {
  const cleaned = name
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/^\.+/, '')
    .trim();
  return cleaned.length > 0 ? cleaned : `instagram_${Date.now()}.mp4`;
}

function uint8ToBase64(bytes: Uint8Array): string {
  const CHUNK_SIZE = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    const chunk = bytes.subarray(i, i + CHUNK_SIZE);
    parts.push(String.fromCharCode(...chunk));
  }
  return btoa(parts.join(''));
}

async function handleDownloadZip(
  archiveName: string,
  items: Array<{ url: string; filename: string }>,
): Promise<void> {
  const entries: ZipEntryInput[] = [];
  const usedNames = new Set<string>();

  for (const item of items) {
    if (!isAllowedMediaUrl(item.url)) continue;
    const response = await fetch(item.url);
    if (!response.ok) continue;
    const buffer = await response.arrayBuffer();
    let safeName = sanitizeFilename(item.filename);
    if (usedNames.has(safeName)) {
      const dot = safeName.lastIndexOf('.');
      const stem = dot > 0 ? safeName.slice(0, dot) : safeName;
      const ext = dot > 0 ? safeName.slice(dot) : '';
      let n = 2;
      while (usedNames.has(`${stem}_${n}${ext}`)) n += 1;
      safeName = `${stem}_${n}${ext}`;
    }
    usedNames.add(safeName);
    entries.push({ name: safeName, data: new Uint8Array(buffer) });
  }

  if (entries.length === 0) {
    throw new Error(t('errDownloadFailed'));
  }

  const zipBytes = buildZipArchive(entries);
  const safeArchive = sanitizeFilename(
    archiveName.endsWith('.zip') ? archiveName : `${archiveName}.zip`,
  );

  // Firefox background script'te Blob URL, Chrome MV3 Service Worker'da data URL kullanılır
  const supportsObjectUrl = typeof URL.createObjectURL === 'function';
  const downloadUrl = supportsObjectUrl
    ? URL.createObjectURL(new Blob([zipBytes.buffer as ArrayBuffer], { type: 'application/zip' }))
    : `data:application/zip;base64,${uint8ToBase64(zipBytes)}`;

  const downloadId = await browser.downloads.download({
    url: downloadUrl,
    filename: safeArchive,
    conflictAction: 'uniquify',
    saveAs: false,
  });

  if (supportsObjectUrl) {
    // İndirme bittiğinde geçici blob URL'sini temizle
    const cleanup = (delta: { id: number; state?: { current?: string } }): void => {
      if (delta.id !== downloadId) return;
      if (delta.state?.current === 'complete' || delta.state?.current === 'interrupted') {
        URL.revokeObjectURL(downloadUrl);
        browser.downloads.onChanged.removeListener(cleanup);
      }
    };
    browser.downloads.onChanged.addListener(cleanup);
    // Güvenlik ağı: 2 dakika sonra mutlaka temizle
    setTimeout(() => {
      URL.revokeObjectURL(downloadUrl);
      browser.downloads.onChanged.removeListener(cleanup);
    }, 120_000);
  }
}

export default defineBackground(() => {
  browser.runtime.onMessage.addListener(
    (rawMessage: unknown, _sender, sendResponse: (res: RuntimeResponse) => void) => {
      const message = rawMessage as RuntimeRequest | undefined;
      if (!message || typeof message !== 'object' || !('type' in message)) {
        return false;
      }

      if (message.type === 'OPEN_IN_NEW_TAB') {
        if (!isAllowedMediaUrl(message.url)) {
          sendResponse({ ok: false, error: t('errInvalidMediaUrl') });
          return false;
        }

        browser.tabs
          .create({ url: message.url, active: true })
          .then(() => sendResponse({ ok: true }))
          .catch((err: unknown) =>
            sendResponse({
              ok: false,
              error: err instanceof Error ? err.message : t('errOpenTabFailed'),
            }),
          );
        return true;
      }

      if (message.type === 'DOWNLOAD_MEDIA') {
        if (!isAllowedMediaUrl(message.url)) {
          sendResponse({ ok: false, error: t('errInvalidDownloadUrl') });
          return false;
        }

        browser.downloads
          .download({
            url: message.url,
            filename: sanitizeFilename(message.filename),
            conflictAction: 'uniquify',
            saveAs: false,
          })
          .then(() => sendResponse({ ok: true }))
          .catch((err: unknown) =>
            sendResponse({
              ok: false,
              error: err instanceof Error ? err.message : t('errDownloadFailed'),
            }),
          );
        return true;
      }

      if (message.type === 'DOWNLOAD_ZIP') {
        handleDownloadZip(message.archiveName, message.items)
          .then(() => sendResponse({ ok: true }))
          .catch((err: unknown) =>
            sendResponse({
              ok: false,
              error: err instanceof Error ? err.message : t('errDownloadFailed'),
            }),
          );
        return true;
      }

      return false;
    },
  );
});
