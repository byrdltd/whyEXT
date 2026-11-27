import { DESIGN_TOKENS_CSS } from './design-tokens';
import type { CarouselHint } from './dom-resolver';
import { t } from './i18n';
import {
  createCheckIcon,
  createDownloadIcon,
  createGridIcon,
  createOpenTabIcon,
  setButtonIcon,
} from './icons';
import type { ExtensionSettings } from './types';
import { computeSafeTopOffset, getClippedVisibleBox } from './visibility';

export interface ImageActionsCallbacks {
  onDownload: (img: HTMLImageElement) => Promise<boolean>;
  onOpenNewTab: (img: HTMLImageElement) => Promise<boolean>;
  onOpenGallery: (img: HTMLImageElement) => Promise<boolean>;
}

const IMAGE_ACTIONS_STYLES = `
${DESIGN_TOKENS_CSS}

:host {
  all: initial;
  position: fixed;
  z-index: 2147483644;
  pointer-events: none;
  font-family: var(--ilb-font-sans);
}

.pill {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 4px;
  border-radius: var(--ilb-radius-pill);
  background: var(--ilb-surface-glass);
  backdrop-filter: var(--ilb-blur-md);
  box-shadow: var(--ilb-shadow-sm);
  border: 1px solid var(--ilb-border-default);
}

button.btn {
  all: unset;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--ilb-control-sm);
  height: var(--ilb-control-sm);
  border-radius: 50%;
  color: var(--ilb-text-primary);
  cursor: pointer;
  transition: background-color var(--ilb-duration-fast) var(--ilb-ease), color var(--ilb-duration-fast) var(--ilb-ease);
}

button.btn:hover {
  background: var(--ilb-surface-interactive-hover);
}

button.btn.busy {
  opacity: 0.55;
  cursor: progress;
}

button.btn.success {
  color: var(--ilb-status-success);
}

button.btn.error {
  color: var(--ilb-status-danger);
}

button.btn.gallery {
  width: auto;
  padding: 0 8px;
  gap: 4px;
  border-radius: var(--ilb-radius-pill);
  font-size: 11px;
  font-weight: 600;
}

button.btn.gallery svg {
  width: 14px;
  height: 14px;
}

button.btn.gallery.hidden {
  display: none;
}
`;

export class ImageActionsController {
  private host: HTMLDivElement;
  private shadow: ShadowRoot;
  private pill: HTMLDivElement;
  private galleryBtn: HTMLButtonElement;
  private galleryCountEl: HTMLSpanElement;
  private openTabBtn: HTMLButtonElement;
  private downloadBtn: HTMLButtonElement;
  private destroyed = false;

  constructor(
    private img: HTMLImageElement,
    private settings: ExtensionSettings,
    private callbacks: ImageActionsCallbacks,
  ) {
    this.host = document.createElement('div');
    this.host.setAttribute('data-dockdeck-image-ui', '1');
    this.shadow = this.host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = IMAGE_ACTIONS_STYLES;
    this.shadow.appendChild(style);

    this.pill = document.createElement('div');
    this.pill.className = 'pill';

    this.galleryBtn = document.createElement('button');
    this.galleryBtn.type = 'button';
    this.galleryBtn.className = 'btn gallery hidden';
    this.galleryBtn.title = t('galleryOpenTitle');
    this.galleryCountEl = document.createElement('span');
    this.galleryBtn.append(createGridIcon(), this.galleryCountEl);

    this.openTabBtn = document.createElement('button');
    this.openTabBtn.type = 'button';
    this.openTabBtn.className = 'btn';
    this.openTabBtn.title = t('imageOpenTabTitle');
    setButtonIcon(this.openTabBtn, createOpenTabIcon());

    this.downloadBtn = document.createElement('button');
    this.downloadBtn.type = 'button';
    this.downloadBtn.className = 'btn';
    this.downloadBtn.title = t('imageDownloadTitle');
    setButtonIcon(this.downloadBtn, createDownloadIcon());

    this.pill.append(this.galleryBtn, this.openTabBtn, this.downloadBtn);
    this.shadow.appendChild(this.pill);
    document.documentElement.appendChild(this.host);

    this.bindEvents();
    this.updatePosition();
  }

  private stopPropagation = (e: Event): void => {
    e.stopPropagation();
  };

  private bindEvents(): void {
    this.pill.addEventListener('click', this.stopPropagation);
    this.pill.addEventListener('mousedown', this.stopPropagation);
    this.pill.addEventListener('pointerdown', this.stopPropagation);

    this.galleryBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      if (this.galleryBtn.classList.contains('busy')) return;
      this.galleryBtn.classList.add('busy');
      try {
        await this.callbacks.onOpenGallery(this.img);
      } finally {
        if (!this.destroyed) this.galleryBtn.classList.remove('busy');
      }
    });

    this.openTabBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      await this.runAction(this.openTabBtn, createOpenTabIcon, () =>
        this.callbacks.onOpenNewTab(this.img),
      );
    });

    this.downloadBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      await this.runAction(this.downloadBtn, createDownloadIcon, () =>
        this.callbacks.onDownload(this.img),
      );
    });
  }

  private async runAction(
    button: HTMLButtonElement,
    restoreIcon: () => SVGSVGElement,
    action: () => Promise<boolean>,
  ): Promise<void> {
    if (button.classList.contains('busy')) return;
    button.classList.add('busy');
    button.classList.remove('success', 'error');
    try {
      const ok = await action();
      button.classList.remove('busy');
      if (ok) {
        button.classList.add('success');
        setButtonIcon(button, createCheckIcon());
        window.setTimeout(() => {
          if (this.destroyed) return;
          button.classList.remove('success');
          setButtonIcon(button, restoreIcon());
        }, 1200);
      } else {
        button.classList.add('error');
        window.setTimeout(() => {
          if (!this.destroyed) button.classList.remove('error');
        }, 1400);
      }
    } catch {
      button.classList.remove('busy');
      button.classList.add('error');
      window.setTimeout(() => {
        if (!this.destroyed) button.classList.remove('error');
      }, 1400);
    }
  }

  updateCarouselHint(hint: CarouselHint): void {
    if (this.destroyed) return;
    if (!hint.isCarousel) {
      this.galleryBtn.classList.add('hidden');
      return;
    }
    this.galleryBtn.classList.remove('hidden');
    this.galleryCountEl.textContent = hint.count >= 2 ? String(hint.count) : '';
  }

  updateSettings(next: ExtensionSettings): void {
    this.settings = next;
    this.host.style.display = next.enabled && next.showImageButtons ? 'block' : 'none';
  }

  updatePosition(): void {
    if (this.destroyed) return;
    if (!this.settings.enabled || !this.settings.showImageButtons || !this.img.isConnected) {
      this.host.style.display = 'none';
      return;
    }

    const box = getClippedVisibleBox(this.img);
    if (
      !box ||
      box.width < 160 ||
      box.height < 160 ||
      box.visibleWidthRatio < 0.6 ||
      box.visibleHeightRatio < 0.35
    ) {
      this.host.style.display = 'none';
      return;
    }

    this.host.style.display = 'block';
    const pillWidth = this.pill.offsetWidth || 72;
    const topOffset = computeSafeTopOffset(this.img, box);
    const viewportLeft = Math.max(box.left + 8, box.right - pillWidth - 10);
    const viewportTop = Math.max(8, box.top + topOffset);

    if (box.isFixedContext) {
      this.host.style.position = 'fixed';
      this.host.style.left = `${Math.round(viewportLeft)}px`;
      this.host.style.top = `${Math.round(viewportTop)}px`;
    } else {
      // Belge akışında position: absolute → APZ ile sıfır kaydırma titremesi
      this.host.style.position = 'absolute';
      this.host.style.left = `${Math.round(viewportLeft + window.scrollX)}px`;
      this.host.style.top = `${Math.round(viewportTop + window.scrollY)}px`;
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.host.remove();
  }
}
