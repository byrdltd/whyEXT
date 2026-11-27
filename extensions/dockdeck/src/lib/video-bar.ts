import { DESIGN_TOKENS_CSS } from './design-tokens';
import type { CarouselHint } from './dom-resolver';
import { t } from './i18n';
import {
  createCheckIcon,
  createDownloadIcon,
  createGridIcon,
  createOpenTabIcon,
  createPauseIcon,
  createPlayIcon,
  createVolumeMutedIcon,
  createVolumeOnIcon,
  setButtonIcon,
} from './icons';
import type { ExtensionSettings } from './types';
import { computeSafeTopOffset, getClippedVisibleBox, type VisibleBox } from './visibility';

const SPEED_STEPS = [1, 1.25, 1.5, 2, 0.5, 0.75] as const;
const SCRUBBER_HOST_HEIGHT = 42;

export interface VideoBarCallbacks {
  onDownload: (video: HTMLVideoElement) => Promise<boolean>;
  onOpenNewTab: (video: HTMLVideoElement) => Promise<boolean>;
  onOpenGallery: (video: HTMLVideoElement) => Promise<boolean>;
  onVolumeChange: (volume: number, muted: boolean) => void;
  onPlaybackRateChange: (rate: number) => void;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Sağ üst köşedeki birleşik cam aksiyon hapı:
 * [Oynat/Duraklat] [Ses + kaydırıcı] [Hız] [Galeri] [Yeni Sekme] [İndir]
 */
const TOP_PILL_STYLES = `
${DESIGN_TOKENS_CSS}

:host {
  all: initial;
  position: fixed;
  z-index: 2147483645;
  pointer-events: none;
  font-family: var(--ilb-font-sans);
}

.pill {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 4px;
  border-radius: var(--ilb-radius-pill);
  background: var(--ilb-surface-glass);
  backdrop-filter: var(--ilb-blur-md);
  box-shadow: var(--ilb-shadow-sm);
  border: 1px solid var(--ilb-border-default);
  color: var(--ilb-text-primary);
  user-select: none;
  -webkit-user-select: none;
  opacity: 0.78;
  transition: opacity var(--ilb-duration-normal) var(--ilb-ease), border-color var(--ilb-duration-fast) var(--ilb-ease);
}

.pill:hover,
.pill:focus-within {
  opacity: 1;
  border-color: var(--ilb-border-strong);
}

.divider {
  width: 1px;
  height: 14px;
  background: var(--ilb-border-subtle);
  margin: 0 2px;
  flex-shrink: 0;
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

button.btn svg {
  width: 14px;
  height: 14px;
}

button.btn:hover {
  background: var(--ilb-surface-interactive-hover);
}

button.btn.speed {
  width: auto;
  padding: 0 7px;
  border-radius: var(--ilb-radius-pill);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.2px;
}

button.btn.gallery {
  width: auto;
  padding: 0 8px;
  gap: 4px;
  border-radius: var(--ilb-radius-pill);
  font-size: 11px;
  font-weight: 600;
}

button.btn.gallery.hidden {
  display: none;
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

.volume-wrap {
  display: inline-flex;
  align-items: center;
}

.volume-slider {
  width: 0;
  opacity: 0;
  height: 3px;
  accent-color: var(--ilb-text-primary);
  cursor: pointer;
  margin: 0;
  pointer-events: none;
  transition: width var(--ilb-duration-normal) var(--ilb-ease), opacity var(--ilb-duration-fast) var(--ilb-ease), margin var(--ilb-duration-normal) var(--ilb-ease);
}

.volume-wrap:hover .volume-slider,
.volume-wrap:focus-within .volume-slider {
  width: 52px;
  opacity: 1;
  margin: 0 5px 0 2px;
  pointer-events: auto;
}
`;

/**
 * Alt kenardaki ince sürüklenebilir zaman çizelgesi + yüzen süre balonu:
 * Koyu tam bar yok; Instagram'ın kendi alt butonlarıyla sıfır çakışma.
 */
const SCRUBBER_STYLES = `
${DESIGN_TOKENS_CSS}

:host {
  all: initial;
  position: fixed;
  z-index: 2147483645;
  height: ${SCRUBBER_HOST_HEIGHT}px;
  pointer-events: none;
  font-family: var(--ilb-font-sans);
  box-sizing: border-box;
}

.root {
  position: relative;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.time-bubble {
  position: absolute;
  bottom: 16px;
  left: 0;
  transform: translateX(-50%);
  padding: 3px 7px;
  border-radius: var(--ilb-radius-sm);
  background: var(--ilb-surface-glass);
  backdrop-filter: var(--ilb-blur-sm);
  border: 1px solid var(--ilb-border-default);
  box-shadow: var(--ilb-shadow-sm);
  color: var(--ilb-text-primary);
  font-size: var(--ilb-font-xs);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transition: opacity var(--ilb-duration-fast) var(--ilb-ease);
}

.root.active .time-bubble {
  opacity: 1;
}

.scrubber-zone {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 14px;
  display: flex;
  align-items: flex-end;
  cursor: pointer;
  pointer-events: auto;
  touch-action: none;
}

.scrubber-track {
  position: relative;
  width: 100%;
  height: 3px;
  background: rgba(255, 255, 255, 0.24);
  transition: height var(--ilb-duration-fast) var(--ilb-ease), background-color var(--ilb-duration-fast) var(--ilb-ease);
}

.root.active .scrubber-track {
  height: 6px;
  background: rgba(255, 255, 255, 0.30);
}

.scrubber-buffered {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 0%;
  background: rgba(255, 255, 255, 0.40);
}

.scrubber-fill {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 0%;
  background: var(--ilb-accent);
}

.scrubber-thumb {
  position: absolute;
  top: 50%;
  left: 0%;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: var(--ilb-text-primary);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.55);
  transform: translate(-50%, -50%);
  opacity: 0;
  transition: opacity var(--ilb-duration-fast) var(--ilb-ease);
}

.root.active .scrubber-thumb {
  opacity: 1;
}
`;

export class VideoBarController {
  private scrubberHost: HTMLDivElement;
  private scrubberShadow: ShadowRoot;
  private scrubberRoot: HTMLDivElement;
  private timeBubbleEl: HTMLDivElement;
  private scrubberZone: HTMLDivElement;
  private bufferedEl: HTMLDivElement;
  private fillEl: HTMLDivElement;
  private thumbEl: HTMLDivElement;

  private pillHost: HTMLDivElement;
  private pillShadow: ShadowRoot;
  private pillEl: HTMLDivElement;
  private playBtn: HTMLButtonElement;
  private volumeBtn: HTMLButtonElement;
  private volumeSlider: HTMLInputElement;
  private speedBtn: HTMLButtonElement;
  private galleryBtn: HTMLButtonElement;
  private galleryCountEl: HTMLSpanElement;
  private openTabBtn: HTMLButtonElement;
  private downloadBtn: HTMLButtonElement;

  private dragging = false;
  private hoveringScrubber = false;
  private hoverRatio: number | null = null;
  private isCarousel = false;
  private lastBox: VisibleBox | null = null;
  private destroyed = false;
  private lastVolumeBeforeMute = 0.8;

  constructor(
    private video: HTMLVideoElement,
    private settings: ExtensionSettings,
    private callbacks: VideoBarCallbacks,
  ) {
    // 1. Alt kenar ince zaman çizelgesi + yüzen süre balonu
    this.scrubberHost = document.createElement('div');
    this.scrubberHost.setAttribute('data-dockdeck-video-scrubber', '1');
    this.scrubberShadow = this.scrubberHost.attachShadow({ mode: 'open' });

    const scrubberStyle = document.createElement('style');
    scrubberStyle.textContent = SCRUBBER_STYLES;
    this.scrubberShadow.appendChild(scrubberStyle);

    this.scrubberRoot = document.createElement('div');
    this.scrubberRoot.className = 'root';

    this.timeBubbleEl = document.createElement('div');
    this.timeBubbleEl.className = 'time-bubble';
    this.timeBubbleEl.textContent = '0:00 / 0:00';

    this.scrubberZone = document.createElement('div');
    this.scrubberZone.className = 'scrubber-zone';
    this.scrubberZone.setAttribute('role', 'slider');
    this.scrubberZone.setAttribute('aria-label', t('videoTimelineAria'));

    const track = document.createElement('div');
    track.className = 'scrubber-track';
    this.bufferedEl = document.createElement('div');
    this.bufferedEl.className = 'scrubber-buffered';
    this.fillEl = document.createElement('div');
    this.fillEl.className = 'scrubber-fill';
    this.thumbEl = document.createElement('div');
    this.thumbEl.className = 'scrubber-thumb';
    track.append(this.bufferedEl, this.fillEl, this.thumbEl);
    this.scrubberZone.appendChild(track);

    this.scrubberRoot.append(this.timeBubbleEl, this.scrubberZone);
    this.scrubberShadow.appendChild(this.scrubberRoot);
    document.documentElement.appendChild(this.scrubberHost);

    // 2. Sağ üst birleşik cam aksiyon hapı
    this.pillHost = document.createElement('div');
    this.pillHost.setAttribute('data-dockdeck-video-pill', '1');
    this.pillShadow = this.pillHost.attachShadow({ mode: 'open' });

    const pillStyle = document.createElement('style');
    pillStyle.textContent = TOP_PILL_STYLES;
    this.pillShadow.appendChild(pillStyle);

    this.pillEl = document.createElement('div');
    this.pillEl.className = 'pill';

    this.playBtn = document.createElement('button');
    this.playBtn.type = 'button';
    this.playBtn.className = 'btn';
    this.playBtn.title = t('videoPlayPause');

    const volumeWrap = document.createElement('div');
    volumeWrap.className = 'volume-wrap';

    this.volumeBtn = document.createElement('button');
    this.volumeBtn.type = 'button';
    this.volumeBtn.className = 'btn';
    this.volumeBtn.title = t('videoMuteUnmute');

    this.volumeSlider = document.createElement('input');
    this.volumeSlider.type = 'range';
    this.volumeSlider.className = 'volume-slider';
    this.volumeSlider.min = '0';
    this.volumeSlider.max = '1';
    this.volumeSlider.step = '0.05';
    this.volumeSlider.setAttribute('aria-label', t('videoVolumeAria'));
    volumeWrap.append(this.volumeBtn, this.volumeSlider);

    this.speedBtn = document.createElement('button');
    this.speedBtn.type = 'button';
    this.speedBtn.className = 'btn speed';
    this.speedBtn.title = t('videoSpeedTitle');
    this.speedBtn.textContent = '1x';

    const divider = document.createElement('span');
    divider.className = 'divider';

    this.galleryBtn = document.createElement('button');
    this.galleryBtn.type = 'button';
    this.galleryBtn.className = 'btn gallery hidden';
    this.galleryBtn.title = t('galleryOpenTitle');
    this.galleryCountEl = document.createElement('span');
    this.galleryBtn.append(createGridIcon(), this.galleryCountEl);

    this.openTabBtn = document.createElement('button');
    this.openTabBtn.type = 'button';
    this.openTabBtn.className = 'btn';
    this.openTabBtn.title = t('videoOpenTabTitle');
    setButtonIcon(this.openTabBtn, createOpenTabIcon());

    this.downloadBtn = document.createElement('button');
    this.downloadBtn.type = 'button';
    this.downloadBtn.className = 'btn';
    this.downloadBtn.title = t('videoDownloadTitle');
    setButtonIcon(this.downloadBtn, createDownloadIcon());

    this.pillEl.append(
      this.playBtn,
      volumeWrap,
      this.speedBtn,
      divider,
      this.galleryBtn,
      this.openTabBtn,
      this.downloadBtn,
    );
    this.pillShadow.appendChild(this.pillEl);
    document.documentElement.appendChild(this.pillHost);

    this.applySavedPreferences();
    this.bindEvents();
    this.syncState();
    this.updatePosition();
  }

  private applySavedPreferences(): void {
    if (this.settings.rememberVolume) {
      const clampedVol = Math.max(0, Math.min(1, this.settings.savedVolume));
      this.lastVolumeBeforeMute = clampedVol > 0 ? clampedVol : 0.8;
      this.video.volume = clampedVol;
      if (this.settings.savedPlaybackRate && this.settings.savedPlaybackRate !== 1) {
        this.video.playbackRate = this.settings.savedPlaybackRate;
      }
    }
  }

  private stopPropagation = (event: Event): void => {
    event.stopPropagation();
  };

  private updateScrubberActiveState(): void {
    const active = this.hoveringScrubber || this.dragging;
    this.scrubberRoot.classList.toggle('active', active);
  }

  private updateTimeBubblePosition(ratio: number, previewTime: number): void {
    const duration = this.video.duration;
    this.timeBubbleEl.textContent = `${formatTime(previewTime)} / ${formatTime(duration)}`;

    const zoneWidth = this.scrubberZone.offsetWidth || 200;
    const bubbleWidth = this.timeBubbleEl.offsetWidth || 72;
    const minPx = bubbleWidth / 2 + 6;
    const maxPx = Math.max(minPx, zoneWidth - bubbleWidth / 2 - 6);
    const clampedPx = Math.max(minPx, Math.min(maxPx, ratio * zoneWidth));
    this.timeBubbleEl.style.left = `${Math.round(clampedPx)}px`;
  }

  private bindEvents(): void {
    // Olayların Instagram'ın alt tıklama katmanlarına sızmasını engelle
    for (const target of [this.pillEl, this.scrubberZone]) {
      target.addEventListener('click', this.stopPropagation);
      target.addEventListener('mousedown', this.stopPropagation);
      target.addEventListener('pointerdown', this.stopPropagation);
      target.addEventListener('dblclick', this.stopPropagation);
    }

    this.playBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (this.video.paused) {
        this.video.play().catch(() => {});
      } else {
        this.video.pause();
      }
    });

    this.volumeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (this.video.muted || this.video.volume === 0) {
        this.video.muted = false;
        this.video.volume = this.lastVolumeBeforeMute > 0 ? this.lastVolumeBeforeMute : 0.8;
      } else {
        this.lastVolumeBeforeMute = this.video.volume;
        this.video.muted = true;
      }
      this.callbacks.onVolumeChange(this.video.volume, this.video.muted);
      this.syncVolume();
    });

    this.volumeSlider.addEventListener('input', () => {
      const val = Number.parseFloat(this.volumeSlider.value);
      if (!Number.isFinite(val)) return;
      this.video.volume = val;
      this.video.muted = val === 0;
      if (val > 0) this.lastVolumeBeforeMute = val;
      this.callbacks.onVolumeChange(this.video.volume, this.video.muted);
      this.syncVolume();
    });

    this.speedBtn.addEventListener('click', (e) => {
      e.preventDefault();
      const current = this.video.playbackRate;
      const idx = SPEED_STEPS.findIndex((s) => Math.abs(s - current) < 0.01);
      const next = SPEED_STEPS[(idx + 1) % SPEED_STEPS.length] ?? 1;
      this.video.playbackRate = next;
      this.callbacks.onPlaybackRateChange(next);
      this.syncSpeed();
    });

    this.speedBtn.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.video.playbackRate = 1;
      this.callbacks.onPlaybackRateChange(1);
      this.syncSpeed();
    });

    this.galleryBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      if (this.galleryBtn.classList.contains('busy')) return;
      this.galleryBtn.classList.add('busy');
      this.galleryBtn.classList.remove('error');
      try {
        const ok = await this.callbacks.onOpenGallery(this.video);
        if (!ok && !this.destroyed) {
          this.galleryBtn.classList.add('error');
          window.setTimeout(() => {
            if (!this.destroyed) this.galleryBtn.classList.remove('error');
          }, 1200);
        }
      } finally {
        if (!this.destroyed) this.galleryBtn.classList.remove('busy');
      }
    });

    this.openTabBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      await this.runAction(this.openTabBtn, createOpenTabIcon, () =>
        this.callbacks.onOpenNewTab(this.video),
      );
    });

    this.downloadBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      await this.runAction(this.downloadBtn, createDownloadIcon, () =>
        this.callbacks.onDownload(this.video),
      );
    });

    // Alt ince zaman çizelgesi etkileşimleri
    this.scrubberZone.addEventListener('pointerenter', (e) => {
      this.hoveringScrubber = true;
      this.updateScrubberActiveState();
      this.previewFromPointer(e.clientX);
    });

    this.scrubberZone.addEventListener('pointerleave', () => {
      this.hoveringScrubber = false;
      this.hoverRatio = null;
      this.updateScrubberActiveState();
    });

    this.scrubberZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.dragging = true;
      this.updateScrubberActiveState();
      this.scrubberZone.setPointerCapture(e.pointerId);
      this.seekFromPointer(e.clientX);
    });

    this.scrubberZone.addEventListener('pointermove', (e) => {
      if (this.dragging) {
        this.seekFromPointer(e.clientX);
      } else if (this.hoveringScrubber) {
        this.previewFromPointer(e.clientX);
      }
    });

    const endDrag = (e: PointerEvent): void => {
      if (!this.dragging) return;
      this.dragging = false;
      if (this.scrubberZone.hasPointerCapture(e.pointerId)) {
        this.scrubberZone.releasePointerCapture(e.pointerId);
      }
      this.updateScrubberActiveState();
    };

    this.scrubberZone.addEventListener('pointerup', endDrag);
    this.scrubberZone.addEventListener('pointercancel', endDrag);

    this.video.addEventListener('play', this.syncState);
    this.video.addEventListener('pause', this.syncState);
    this.video.addEventListener('timeupdate', this.syncProgress);
    this.video.addEventListener('progress', this.syncBuffered);
    this.video.addEventListener('loadedmetadata', this.syncState);
    this.video.addEventListener('durationchange', this.syncProgress);
    this.video.addEventListener('volumechange', this.syncVolume);
    this.video.addEventListener('ratechange', this.syncSpeed);
  }

  private getRatioFromClientX(clientX: number): number {
    const rect = this.scrubberZone.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  }

  private previewFromPointer(clientX: number): void {
    const duration = this.video.duration;
    const ratio = this.getRatioFromClientX(clientX);
    this.hoverRatio = ratio;
    const previewTime = Number.isFinite(duration) && duration > 0 ? ratio * duration : 0;
    this.updateTimeBubblePosition(ratio, previewTime);
  }

  private seekFromPointer(clientX: number): void {
    const duration = this.video.duration;
    if (!Number.isFinite(duration) || duration <= 0) return;
    const ratio = this.getRatioFromClientX(clientX);
    this.hoverRatio = ratio;
    this.video.currentTime = ratio * duration;
    this.syncProgress();
    this.updateTimeBubblePosition(ratio, this.video.currentTime);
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

  private syncState = (): void => {
    setButtonIcon(this.playBtn, this.video.paused ? createPlayIcon() : createPauseIcon());
    this.syncProgress();
    this.syncBuffered();
    this.syncVolume();
    this.syncSpeed();
  };

  private syncProgress = (): void => {
    const duration = this.video.duration;
    const current = this.video.currentTime;
    const ratio = Number.isFinite(duration) && duration > 0 ? Math.min(1, current / duration) : 0;
    const pctStr = `${ratio * 100}%`;
    this.fillEl.style.width = pctStr;
    this.thumbEl.style.left = pctStr;
    if (!this.hoveringScrubber || this.dragging) {
      this.updateTimeBubblePosition(this.hoverRatio ?? ratio, current);
    }
  };

  private syncBuffered = (): void => {
    const duration = this.video.duration;
    if (!Number.isFinite(duration) || duration <= 0 || this.video.buffered.length === 0) {
      this.bufferedEl.style.width = '0%';
      return;
    }
    const end = this.video.buffered.end(this.video.buffered.length - 1);
    const pct = Math.max(0, Math.min(100, (end / duration) * 100));
    this.bufferedEl.style.width = `${pct}%`;
  };

  private syncVolume = (): void => {
    const effective = this.video.muted ? 0 : this.video.volume;
    this.volumeSlider.value = String(effective);
    setButtonIcon(
      this.volumeBtn,
      effective === 0 ? createVolumeMutedIcon() : createVolumeOnIcon(),
    );
  };

  private syncSpeed = (): void => {
    const rate = this.video.playbackRate || 1;
    this.speedBtn.textContent = `${Number(rate.toFixed(2))}x`;
  };

  updateCarouselHint(hint: CarouselHint): void {
    if (this.destroyed) return;
    if (hint.isCarousel) {
      this.isCarousel = true;
      this.galleryBtn.classList.remove('hidden');
      this.galleryCountEl.textContent = hint.count >= 2 ? String(hint.count) : '';
      this.updatePillPosition();
    } else if (!this.isCarousel) {
      this.galleryBtn.classList.add('hidden');
    }
  }

  private updatePillPosition(): void {
    if (this.destroyed || !this.lastBox || !this.settings.enabled || !this.settings.showVideoBar) {
      this.pillHost.style.display = 'none';
      return;
    }
    const box = this.lastBox;
    this.pillHost.style.display = 'block';
    const pillWidth = this.pillEl.offsetWidth || 168;
    const topOffset = computeSafeTopOffset(this.video, box);
    const viewportLeft = Math.max(box.left + 8, box.right - pillWidth - 10);
    const viewportTop = Math.max(8, box.top + topOffset);

    if (box.isFixedContext) {
      this.pillHost.style.position = 'fixed';
      this.pillHost.style.left = `${Math.round(viewportLeft)}px`;
      this.pillHost.style.top = `${Math.round(viewportTop)}px`;
    } else {
      this.pillHost.style.position = 'absolute';
      this.pillHost.style.left = `${Math.round(viewportLeft + window.scrollX)}px`;
      this.pillHost.style.top = `${Math.round(viewportTop + window.scrollY)}px`;
    }
  }

  updateSettings(next: ExtensionSettings): void {
    this.settings = next;
    const visible = next.enabled && next.showVideoBar;
    this.scrubberHost.style.display = visible ? 'block' : 'none';
    this.pillHost.style.display = visible ? 'block' : 'none';
    if (visible) this.updatePosition();
  }

  updatePosition(): void {
    if (this.destroyed) return;
    if (!this.settings.enabled || !this.settings.showVideoBar || !this.video.isConnected) {
      this.lastBox = null;
      this.scrubberHost.style.display = 'none';
      this.pillHost.style.display = 'none';
      return;
    }

    const box = getClippedVisibleBox(this.video);
    if (
      !box ||
      box.width < 150 ||
      box.height < 120 ||
      box.visibleWidthRatio < 0.6 ||
      box.visibleHeightRatio < 0.35
    ) {
      this.lastBox = null;
      this.scrubberHost.style.display = 'none';
      this.pillHost.style.display = 'none';
      return;
    }

    this.lastBox = box;
    this.scrubberHost.style.display = 'block';
    this.scrubberHost.style.width = `${Math.round(box.width)}px`;

    const viewportTop = Math.min(
      window.innerHeight - SCRUBBER_HOST_HEIGHT,
      box.bottom - SCRUBBER_HOST_HEIGHT,
    );

    if (box.isFixedContext) {
      this.scrubberHost.style.position = 'fixed';
      this.scrubberHost.style.left = `${Math.round(box.left)}px`;
      this.scrubberHost.style.top = `${Math.round(viewportTop)}px`;
    } else {
      this.scrubberHost.style.position = 'absolute';
      this.scrubberHost.style.left = `${Math.round(box.left + window.scrollX)}px`;
      this.scrubberHost.style.top = `${Math.round(viewportTop + window.scrollY)}px`;
    }

    this.updatePillPosition();
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.video.removeEventListener('play', this.syncState);
    this.video.removeEventListener('pause', this.syncState);
    this.video.removeEventListener('timeupdate', this.syncProgress);
    this.video.removeEventListener('progress', this.syncBuffered);
    this.video.removeEventListener('loadedmetadata', this.syncState);
    this.video.removeEventListener('durationchange', this.syncProgress);
    this.video.removeEventListener('volumechange', this.syncVolume);
    this.video.removeEventListener('ratechange', this.syncSpeed);
    this.scrubberHost.remove();
    this.pillHost.remove();
  }
}
