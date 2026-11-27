import { DEFAULT_SETTINGS, type ExtensionSettings } from './types';

const STORAGE_KEY = 'dockdeck_settings_v1';

export async function loadSettings(): Promise<ExtensionSettings> {
  try {
    const data = await browser.storage.local.get(STORAGE_KEY);
    const stored = data[STORAGE_KEY] as Partial<ExtensionSettings> | undefined;
    if (!stored || typeof stored !== 'object') {
      return { ...DEFAULT_SETTINGS };
    }
    return {
      ...DEFAULT_SETTINGS,
      ...stored,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(patch: Partial<ExtensionSettings>): Promise<ExtensionSettings> {
  const current = await loadSettings();
  const next: ExtensionSettings = { ...current, ...patch };
  try {
    await browser.storage.local.set({ [STORAGE_KEY]: next });
  } catch {
    // Depolama geçici olarak kullanılamıyorsa sessizce devam et
  }
  return next;
}

export function onSettingsChange(listener: (next: ExtensionSettings) => void): () => void {
  const handler = (
    changes: Record<string, { newValue?: unknown }>,
    areaName: string,
  ): void => {
    if (areaName !== 'local') return;
    const change = changes[STORAGE_KEY];
    if (!change || !change.newValue || typeof change.newValue !== 'object') return;
    listener({
      ...DEFAULT_SETTINGS,
      ...(change.newValue as Partial<ExtensionSettings>),
    });
  };
  browser.storage.onChanged.addListener(handler);
  return () => {
    browser.storage.onChanged.removeListener(handler);
  };
}
