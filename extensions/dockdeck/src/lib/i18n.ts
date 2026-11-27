export function t(key: string, substitutions?: string | string[]): string {
  try {
    const msg = browser.i18n.getMessage(key as never, substitutions);
    if (msg) return msg;
  } catch {
    // Çalışma ortamında i18n henüz hazır değilse anahtar döner
  }
  return key;
}
