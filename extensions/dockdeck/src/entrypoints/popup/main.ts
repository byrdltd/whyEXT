import { t } from '@/lib/i18n';
import { loadSettings, saveSettings } from '@/lib/settings';
import type { ExtensionSettings } from '@/lib/types';

type ToggleKey =
  | 'enabled'
  | 'showVideoBar'
  | 'showImageButtons'
  | 'rememberVolume'
  | 'keyboardShortcuts';

const TOGGLE_KEYS: ToggleKey[] = [
  'enabled',
  'showVideoBar',
  'showImageButtons',
  'rememberVolume',
  'keyboardShortcuts',
];

function applyTranslations(): void {
  document.title = t('popupTitle');
  const nodes = document.querySelectorAll<HTMLElement>('[data-i18n]');
  for (const node of nodes) {
    const key = node.getAttribute('data-i18n');
    if (!key) continue;
    node.textContent = t(key);
  }
}

async function init(): Promise<void> {
  applyTranslations();
  const settings = await loadSettings();

  for (const key of TOGGLE_KEYS) {
    const input = document.getElementById(key) as HTMLInputElement | null;
    if (!input) continue;
    input.checked = settings[key];
    input.addEventListener('change', () => {
      const patch: Partial<ExtensionSettings> = { [key]: input.checked };
      saveSettings(patch).catch(() => {});
    });
  }
}

init().catch(() => {});
