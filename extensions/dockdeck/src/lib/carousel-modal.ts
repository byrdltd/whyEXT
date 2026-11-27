import { DESIGN_TOKENS_CSS } from './design-tokens';
import type { CarouselSlide } from './dom-resolver';
import { t } from './i18n';
import {
  createCheckIcon,
  createChevronLeftIcon,
  createChevronRightIcon,
  createCloseIcon,
  createDownloadIcon,
  createOpenTabIcon,
  createPlayIcon,
  setButtonIcon,
} from './icons';

export interface CarouselModalCallbacks {
  onDownload: (url: string, filename: string) => Promise<boolean>;
  onDownloadZip: (archiveName: string, items: Array<{ url: string; filename: string }>) => Promise<boolean>;
  onOpenNewTab: (url: string) => Promise<boolean>;
}

type FilterMode = 'all' | 'image' | 'video';

const MODAL_STYLES = `
${DESIGN_TOKENS_CSS}

:host {
  all: initial;
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  font-family: var(--ilb-font-sans);
  color: var(--ilb-text-primary);
  box-sizing: border-box;
}

* {
  box-sizing: border-box;
}

.backdrop {
  position: fixed;
  inset: 0;
  background: var(--ilb-surface-scrim);
  backdrop-filter: var(--ilb-blur-lg);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.modal {
  width: min(1080px, 94vw);
  max-height: 90vh;
  background: var(--ilb-surface-base);
  border: 1px solid var(--ilb-border-default);
  border-radius: var(--ilb-radius-xl);
  box-shadow: var(--ilb-shadow-lg);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 13px 18px;
  border-bottom: 1px solid var(--ilb-border-subtle);
  background: var(--ilb-surface-elevated);
  flex-shrink: 0;
}

.title-wrap {
  display: flex;
  align-items: center;
  gap: var(--ilb-gap-md);
  min-width: 0;
  flex-wrap: wrap;
}

.title {
  font-size: var(--ilb-font-md);
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--ilb-text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.meta {
  font-size: var(--ilb-font-sm);
  color: var(--ilb-text-muted);
  white-space: nowrap;
}

.filters {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 3px;
  border-radius: var(--ilb-radius-md);
  background: var(--ilb-surface-interactive);
  border: 1px solid var(--ilb-border-subtle);
}

button.filter-btn {
  all: unset;
  padding: 4px 10px;
  border-radius: var(--ilb-radius-sm);
  font-size: 11.5px;
  font-weight: 500;
  color: var(--ilb-text-muted);
  cursor: pointer;
  transition: background-color var(--ilb-duration-fast) var(--ilb-ease), color var(--ilb-duration-fast) var(--ilb-ease);
  white-space: nowrap;
}

button.filter-btn:hover {
  color: var(--ilb-text-primary);
}

button.filter-btn.active {
  background: var(--ilb-surface-interactive-hover);
  color: var(--ilb-text-primary);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

button.action-btn {
  all: unset;
  display: inline-flex;
  align-items: center;
  gap: var(--ilb-gap-sm);
  height: var(--ilb-control-md);
  padding: 0 12px;
  border-radius: var(--ilb-radius-md);
  font-size: var(--ilb-font-sm);
  font-weight: 500;
  color: var(--ilb-text-primary);
  background: var(--ilb-surface-interactive);
  border: 1px solid var(--ilb-border-subtle);
  cursor: pointer;
  transition: background-color var(--ilb-duration-fast) var(--ilb-ease), border-color var(--ilb-duration-fast) var(--ilb-ease);
  white-space: nowrap;
}

button.action-btn svg {
  width: 14px;
  height: 14px;
}

button.action-btn:hover {
  background: var(--ilb-surface-interactive-hover);
  border-color: var(--ilb-border-strong);
}

button.action-btn.primary {
  background: var(--ilb-accent);
  border-color: transparent;
  color: var(--ilb-text-on-accent);
  font-weight: 600;
}

button.action-btn.primary:hover {
  background: var(--ilb-accent-hover);
}

button.action-btn:disabled {
  opacity: 0.55;
  cursor: progress;
}

button.icon-btn {
  all: unset;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--ilb-control-md);
  height: var(--ilb-control-md);
  border-radius: var(--ilb-radius-md);
  color: var(--ilb-text-primary);
  background: var(--ilb-surface-interactive);
  border: 1px solid var(--ilb-border-subtle);
  cursor: pointer;
  transition: background-color var(--ilb-duration-fast) var(--ilb-ease), border-color var(--ilb-duration-fast) var(--ilb-ease), color var(--ilb-duration-fast) var(--ilb-ease);
}

button.icon-btn svg {
  width: 15px;
  height: 15px;
}

button.icon-btn:hover {
  background: var(--ilb-surface-interactive-hover);
  border-color: var(--ilb-border-strong);
}

button.icon-btn.success {
  color: var(--ilb-status-success);
  border-color: var(--ilb-status-success-border);
}

button.icon-btn.error {
  color: var(--ilb-status-danger);
  border-color: var(--ilb-status-danger-border);
}

.body {
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 18px;
  flex: 1;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(195px, 1fr));
  gap: 14px;
}

.card {
  position: relative;
  aspect-ratio: 1 / 1;
  border-radius: var(--ilb-radius-lg);
  overflow: hidden;
  background: var(--ilb-surface-card);
  border: 2px solid var(--ilb-border-subtle);
  cursor: pointer;
  transition: border-color var(--ilb-duration-fast) var(--ilb-ease);
}

.card:hover {
  border-color: var(--ilb-border-strong);
}

.card.is-video {
  border-color: var(--ilb-video-border);
}

.card.is-video:hover {
  border-color: var(--ilb-video-border-hover);
}

.card.selected {
  border-color: var(--ilb-accent);
  box-shadow: 0 0 0 2px var(--ilb-accent-soft);
}

.card-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

/* Video kartlarında ortada sakin buzlu cam Oynat simgesi (konum/ölçek hareketi yok) */
.video-play-center {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  background: rgba(0, 0, 0, 0.22);
}

.video-play-circle {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--ilb-surface-glass);
  backdrop-filter: var(--ilb-blur-sm);
  border: 1.5px solid rgba(255, 255, 255, 0.42);
  color: var(--ilb-text-primary);
  box-shadow: var(--ilb-shadow-sm);
  transition: background-color var(--ilb-duration-fast) var(--ilb-ease), border-color var(--ilb-duration-fast) var(--ilb-ease);
}

.video-play-circle svg {
  width: 18px;
  height: 18px;
  margin-left: 2px;
}

.card:hover .video-play-circle {
  background: var(--ilb-accent);
  border-color: var(--ilb-accent);
}

.card-top {
  position: absolute;
  top: 8px;
  left: 8px;
  right: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  pointer-events: none;
  z-index: 2;
}

.select-badge {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 26px;
  height: var(--ilb-control-xs);
  padding: 0 7px;
  border-radius: var(--ilb-radius-pill);
  background: var(--ilb-surface-glass);
  backdrop-filter: var(--ilb-blur-sm);
  color: var(--ilb-text-primary);
  font-size: 11px;
  font-weight: 600;
  border: 1px solid var(--ilb-border-default);
  cursor: pointer;
  transition: background-color var(--ilb-duration-fast) var(--ilb-ease), border-color var(--ilb-duration-fast) var(--ilb-ease);
}

.select-badge:hover {
  background: var(--ilb-surface-glass-hover);
  border-color: var(--ilb-border-strong);
}

.card.selected .select-badge {
  background: var(--ilb-accent);
  border-color: var(--ilb-accent);
}

.video-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: var(--ilb-control-xs);
  padding: 0 8px;
  border-radius: var(--ilb-radius-pill);
  background: var(--ilb-video-badge-bg);
  color: var(--ilb-text-on-accent);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.4px;
}

.video-badge svg {
  width: 10px;
  height: 10px;
}

.card-actions {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--ilb-gap-sm);
  padding: 24px 8px 8px;
  background: linear-gradient(to top, rgba(8, 8, 12, 0.88) 0%, rgba(8, 8, 12, 0) 100%);
  opacity: 0;
  transition: opacity var(--ilb-duration-fast) var(--ilb-ease);
  z-index: 2;
}

.card:hover .card-actions {
  opacity: 1;
}

/* Büyük Önizleme (Lightbox) */
.lightbox {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 520px;
}

.lightbox-stage {
  position: relative;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #0a0a0e;
  padding: 16px 58px;
  min-height: 380px;
  max-height: 66vh;
}

.lightbox-media {
  max-width: 100%;
  max-height: 62vh;
  border-radius: var(--ilb-radius-md);
  object-fit: contain;
  background: #000000;
  box-shadow: var(--ilb-shadow-md);
}

.nav-btn {
  all: unset;
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--ilb-surface-interactive);
  border: 1px solid var(--ilb-border-default);
  backdrop-filter: var(--ilb-blur-sm);
  color: var(--ilb-text-primary);
  cursor: pointer;
  transition: background-color var(--ilb-duration-fast) var(--ilb-ease), border-color var(--ilb-duration-fast) var(--ilb-ease);
}

.nav-btn:hover:not(:disabled) {
  background: var(--ilb-surface-interactive-hover);
  border-color: var(--ilb-border-strong);
}

.nav-btn.prev {
  left: 12px;
}

.nav-btn.next {
  right: 12px;
}

.nav-btn:disabled {
  opacity: 0.22;
  cursor: default;
}

/* Alt film şeridi (thumbnail strip) */
.thumb-strip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  overflow-x: auto;
  background: var(--ilb-surface-elevated);
  border-top: 1px solid var(--ilb-border-subtle);
  flex-shrink: 0;
}

.thumb-item {
  position: relative;
  width: 54px;
  height: 54px;
  border-radius: var(--ilb-radius-sm);
  overflow: hidden;
  flex-shrink: 0;
  border: 2px solid transparent;
  opacity: 0.56;
  cursor: pointer;
  transition: opacity var(--ilb-duration-fast) var(--ilb-ease), border-color var(--ilb-duration-fast) var(--ilb-ease);
}

.thumb-item:hover {
  opacity: 0.92;
}

.thumb-item.active {
  opacity: 1;
  border-color: var(--ilb-accent);
}

.thumb-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.thumb-video-dot {
  position: absolute;
  right: 3px;
  bottom: 3px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--ilb-video-badge-bg);
  color: var(--ilb-text-on-accent);
  display: flex;
  align-items: center;
  justify-content: center;
}

.thumb-video-dot svg {
  width: 8px;
  height: 8px;
  margin-left: 1px;
}
`;

export class CarouselGalleryModal {
  private host: HTMLDivElement | null = null;
  private shadow: ShadowRoot | null = null;
  private slides: CarouselSlide[] = [];
  private username?: string;
  private code?: string;
  private filterMode: FilterMode = 'all';
  private selectedIndices = new Set<number>();
  private activeLightboxIndex: number | null = null;
  private downloadingAll = false;

  constructor(private callbacks: CarouselModalCallbacks) {}

  isOpen(): boolean {
    return this.host !== null;
  }

  open(params: { slides: CarouselSlide[]; username?: string; code?: string }): void {
    this.close();
    if (params.slides.length === 0) return;

    this.slides = params.slides;
    this.username = params.username;
    this.code = params.code;
    this.filterMode = 'all';
    this.selectedIndices.clear();
    this.activeLightboxIndex = null;
    this.downloadingAll = false;

    this.host = document.createElement('div');
    this.host.setAttribute('data-dockdeck-modal', '1');
    this.shadow = this.host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = MODAL_STYLES;
    this.shadow.appendChild(style);

    document.documentElement.appendChild(this.host);
    window.addEventListener('keydown', this.handleKeyDown, true);
    this.render();
  }

  close(): void {
    if (!this.host) return;
    window.removeEventListener('keydown', this.handleKeyDown, true);
    this.host.remove();
    this.host = null;
    this.shadow = null;
    this.slides = [];
    this.selectedIndices.clear();
    this.activeLightboxIndex = null;
  }

  private getFilteredEntries(): Array<{ slide: CarouselSlide; originalIndex: number }> {
    return this.slides
      .map((slide, originalIndex) => ({ slide, originalIndex }))
      .filter(({ slide }) => this.filterMode === 'all' || slide.kind === this.filterMode);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (!this.host) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (this.activeLightboxIndex !== null) {
        this.activeLightboxIndex = null;
        this.render();
      } else {
        this.close();
      }
      return;
    }

    if (this.activeLightboxIndex !== null) {
      if (e.key === 'ArrowLeft' && this.activeLightboxIndex > 0) {
        e.preventDefault();
        e.stopPropagation();
        this.activeLightboxIndex -= 1;
        this.render();
      } else if (e.key === 'ArrowRight' && this.activeLightboxIndex < this.slides.length - 1) {
        e.preventDefault();
        e.stopPropagation();
        this.activeLightboxIndex += 1;
        this.render();
      }
    }
  };

  private async triggerSingleAction(
    btn: HTMLButtonElement,
    restoreIcon: () => SVGSVGElement,
    action: () => Promise<boolean>,
  ): Promise<void> {
    btn.classList.remove('success', 'error');
    const ok = await action();
    if (ok) {
      btn.classList.add('success');
      setButtonIcon(btn, createCheckIcon());
      window.setTimeout(() => {
        btn.classList.remove('success');
        setButtonIcon(btn, restoreIcon());
      }, 1100);
    } else {
      btn.classList.add('error');
    }
  }

  private async downloadBatch(targetSlides: CarouselSlide[], btn: HTMLButtonElement): Promise<void> {
    if (this.downloadingAll || targetSlides.length === 0) return;
    this.downloadingAll = true;
    btn.disabled = true;

    for (let i = 0; i < targetSlides.length; i++) {
      const slide = targetSlides[i];
      if (!slide) continue;
      btn.textContent = t('actionDownloadingProgress', [String(i + 1), String(targetSlides.length)]);
      await this.callbacks.onDownload(slide.url, slide.filename);
      if (i < targetSlides.length - 1) {
        await new Promise((r) => window.setTimeout(r, 200));
      }
    }

    this.downloadingAll = false;
    btn.disabled = false;
    this.render();
  }

  private render(): void {
    if (!this.shadow) return;

    const existingBackdrop = this.shadow.querySelector('.backdrop');
    if (existingBackdrop) existingBackdrop.remove();

    const backdrop = document.createElement('div');
    backdrop.className = 'backdrop';
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) this.close();
    });
    backdrop.addEventListener(
      'wheel',
      (e) => {
        if (e.target === backdrop) e.preventDefault();
      },
      { passive: false },
    );

    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.addEventListener('click', (e) => e.stopPropagation());

    if (this.activeLightboxIndex !== null) {
      this.renderLightbox(modal, this.activeLightboxIndex);
    } else {
      this.renderGrid(modal);
    }

    backdrop.appendChild(modal);
    this.shadow.appendChild(backdrop);
  }

  private renderGrid(modal: HTMLDivElement): void {
    const header = document.createElement('div');
    header.className = 'header';

    const videoCount = this.slides.filter((s) => s.kind === 'video').length;
    const imageCount = this.slides.length - videoCount;

    const titleWrap = document.createElement('div');
    titleWrap.className = 'title-wrap';

    const title = document.createElement('span');
    title.className = 'title';
    title.textContent = this.username ? `@${this.username}` : t('modalDefaultTitle');

    const meta = document.createElement('span');
    meta.className = 'meta';
    const parts: string[] = [];
    if (imageCount > 0) {
      parts.push(
        t(imageCount === 1 ? 'modalPhotoCountSingle' : 'modalPhotoCountPlural', String(imageCount)),
      );
    }
    if (videoCount > 0) {
      parts.push(
        t(videoCount === 1 ? 'modalVideoCountSingle' : 'modalVideoCountPlural', String(videoCount)),
      );
    }
    meta.textContent = `${t('modalSlidesCount', String(this.slides.length))} · ${parts.join(', ')}`;

    titleWrap.append(title, meta);

    // Hem fotoğraf hem video varsa filtre hapları göster
    if (imageCount > 0 && videoCount > 0) {
      const filters = document.createElement('div');
      filters.className = 'filters';

      const modes: Array<{ mode: FilterMode; label: string }> = [
        { mode: 'all', label: t('filterAll', String(this.slides.length)) },
        { mode: 'image', label: t('filterPhotos', String(imageCount)) },
        { mode: 'video', label: t('filterVideos', String(videoCount)) },
      ];

      for (const item of modes) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = this.filterMode === item.mode ? 'filter-btn active' : 'filter-btn';
        btn.textContent = item.label;
        btn.addEventListener('click', () => {
          this.filterMode = item.mode;
          this.render();
        });
        filters.appendChild(btn);
      }

      titleWrap.appendChild(filters);
    }

    const actions = document.createElement('div');
    actions.className = 'header-actions';

    const visibleEntries = this.getFilteredEntries();
    const allVisibleSelected =
      visibleEntries.length > 0 &&
      visibleEntries.every((e) => this.selectedIndices.has(e.originalIndex));

    const selectAllBtn = document.createElement('button');
    selectAllBtn.type = 'button';
    selectAllBtn.className = 'action-btn';
    selectAllBtn.textContent = allVisibleSelected ? t('actionClearSelection') : t('actionSelectAll');
    selectAllBtn.addEventListener('click', () => {
      if (allVisibleSelected) {
        for (const e of visibleEntries) this.selectedIndices.delete(e.originalIndex);
      } else {
        for (const e of visibleEntries) this.selectedIndices.add(e.originalIndex);
      }
      this.render();
    });

    const downloadZipBtn = document.createElement('button');
    downloadZipBtn.type = 'button';
    downloadZipBtn.className = 'action-btn primary';
    const selectedCount = this.selectedIndices.size;
    downloadZipBtn.textContent =
      selectedCount > 0
        ? t('actionDownloadZipSelected', String(selectedCount))
        : t('actionDownloadZipAll', String(visibleEntries.length));
    downloadZipBtn.addEventListener('click', async () => {
      if (this.downloadingAll) return;
      const targets =
        this.selectedIndices.size > 0
          ? this.slides.filter((_, idx) => this.selectedIndices.has(idx))
          : visibleEntries.map((e) => e.slide);
      if (targets.length === 0) return;
      this.downloadingAll = true;
      downloadZipBtn.disabled = true;
      downloadZipBtn.textContent = t('actionPreparingZip');
      try {
        const parts = ['instagram', this.username, this.code ?? String(Date.now())].filter(Boolean);
        await this.callbacks.onDownloadZip(
          `${parts.join('_')}.zip`,
          targets.map((s) => ({ url: s.url, filename: s.filename })),
        );
      } finally {
        this.downloadingAll = false;
        downloadZipBtn.disabled = false;
        this.render();
      }
    });

    const downloadBatchBtn = document.createElement('button');
    downloadBatchBtn.type = 'button';
    downloadBatchBtn.className = 'action-btn';
    downloadBatchBtn.textContent =
      selectedCount > 0
        ? t('actionDownloadSelected', String(selectedCount))
        : t('actionDownloadAll', String(visibleEntries.length));
    downloadBatchBtn.addEventListener('click', () => {
      const targets =
        this.selectedIndices.size > 0
          ? this.slides.filter((_, idx) => this.selectedIndices.has(idx))
          : visibleEntries.map((e) => e.slide);
      this.downloadBatch(targets, downloadBatchBtn).catch(() => {});
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'icon-btn';
    closeBtn.title = t('actionCloseTitle');
    setButtonIcon(closeBtn, createCloseIcon());
    closeBtn.addEventListener('click', () => this.close());

    actions.append(selectAllBtn, downloadBatchBtn, downloadZipBtn, closeBtn);
    header.append(titleWrap, actions);

    const body = document.createElement('div');
    body.className = 'body';

    const grid = document.createElement('div');
    grid.className = 'grid';

    for (const { slide, originalIndex: idx } of visibleEntries) {
      const isSelected = this.selectedIndices.has(idx);
      const classes = ['card'];
      if (slide.kind === 'video') classes.push('is-video');
      if (isSelected) classes.push('selected');

      const card = document.createElement('div');
      card.className = classes.join(' ');

      const img = document.createElement('img');
      img.className = 'card-img';
      img.src = slide.previewUrl;
      img.alt = t('slideLabel', String(idx + 1));
      img.loading = 'lazy';

      const top = document.createElement('div');
      top.className = 'card-top';

      const selectBadge = document.createElement('button');
      selectBadge.type = 'button';
      selectBadge.className = 'select-badge';
      selectBadge.textContent = isSelected ? `✓ ${idx + 1}` : `${idx + 1}`;
      selectBadge.title = t('slideSelectTitle');
      selectBadge.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.selectedIndices.has(idx)) {
          this.selectedIndices.delete(idx);
        } else {
          this.selectedIndices.add(idx);
        }
        this.render();
      });

      top.appendChild(selectBadge);

      if (slide.kind === 'video') {
        const vBadge = document.createElement('span');
        vBadge.className = 'video-badge';
        vBadge.append(createPlayIcon(), document.createTextNode(t('badgeVideo')));
        top.appendChild(vBadge);
      }

      const cardActions = document.createElement('div');
      cardActions.className = 'card-actions';

      const openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'icon-btn';
      openBtn.title = t('actionOpenNewTab');
      setButtonIcon(openBtn, createOpenTabIcon());
      openBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.triggerSingleAction(openBtn, createOpenTabIcon, () =>
          this.callbacks.onOpenNewTab(slide.url),
        ).catch(() => {});
      });

      const dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'icon-btn';
      dlBtn.title = t('actionDownload');
      setButtonIcon(dlBtn, createDownloadIcon());
      dlBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.triggerSingleAction(dlBtn, createDownloadIcon, () =>
          this.callbacks.onDownload(slide.url, slide.filename),
        ).catch(() => {});
      });

      cardActions.append(openBtn, dlBtn);
      card.append(img);

      if (slide.kind === 'video') {
        const playOverlay = document.createElement('div');
        playOverlay.className = 'video-play-center';
        const playCircle = document.createElement('div');
        playCircle.className = 'video-play-circle';
        playCircle.appendChild(createPlayIcon());
        playOverlay.appendChild(playCircle);
        card.appendChild(playOverlay);
      }

      card.append(top, cardActions);

      card.addEventListener('click', () => {
        this.activeLightboxIndex = idx;
        this.render();
      });

      grid.appendChild(card);
    }

    body.appendChild(grid);
    modal.append(header, body);
  }

  private renderLightbox(modal: HTMLDivElement, idx: number): void {
    const slide = this.slides[idx];
    if (!slide) {
      this.activeLightboxIndex = null;
      this.renderGrid(modal);
      return;
    }

    const header = document.createElement('div');
    header.className = 'header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'title-wrap';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'action-btn';
    backBtn.textContent = t('actionBackToGrid');
    backBtn.addEventListener('click', () => {
      this.activeLightboxIndex = null;
      this.render();
    });

    const counter = document.createElement('span');
    counter.className = 'meta';
    counter.textContent = `${idx + 1} / ${this.slides.length} · ${slide.kind === 'video' ? t('kindVideo') : t('kindPhoto')}`;

    titleWrap.append(backBtn, counter);

    const actions = document.createElement('div');
    actions.className = 'header-actions';

    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'action-btn';
    openBtn.append(createOpenTabIcon(), document.createTextNode(t('actionOpenNewTab')));
    openBtn.addEventListener('click', () => {
      this.callbacks.onOpenNewTab(slide.url).catch(() => {});
    });

    const dlBtn = document.createElement('button');
    dlBtn.type = 'button';
    dlBtn.className = 'action-btn primary';
    dlBtn.append(createDownloadIcon(), document.createTextNode(t('actionDownload')));
    dlBtn.addEventListener('click', () => {
      this.callbacks.onDownload(slide.url, slide.filename).catch(() => {});
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'icon-btn';
    closeBtn.title = t('actionCloseTitle');
    setButtonIcon(closeBtn, createCloseIcon());
    closeBtn.addEventListener('click', () => this.close());

    actions.append(openBtn, dlBtn, closeBtn);
    header.append(titleWrap, actions);

    const stage = document.createElement('div');
    stage.className = 'lightbox-stage';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'nav-btn prev';
    prevBtn.title = t('navPrevTitle');
    prevBtn.disabled = idx === 0;
    setButtonIcon(prevBtn, createChevronLeftIcon());
    prevBtn.addEventListener('click', () => {
      if (idx > 0) {
        this.activeLightboxIndex = idx - 1;
        this.render();
      }
    });

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'nav-btn next';
    nextBtn.title = t('navNextTitle');
    nextBtn.disabled = idx >= this.slides.length - 1;
    setButtonIcon(nextBtn, createChevronRightIcon());
    nextBtn.addEventListener('click', () => {
      if (idx < this.slides.length - 1) {
        this.activeLightboxIndex = idx + 1;
        this.render();
      }
    });

    if (slide.kind === 'video') {
      const video = document.createElement('video');
      video.className = 'lightbox-media';
      video.src = slide.url;
      video.poster = slide.previewUrl;
      video.controls = true;
      video.autoplay = true;
      video.playsInline = true;
      stage.appendChild(video);
    } else {
      const img = document.createElement('img');
      img.className = 'lightbox-media';
      img.src = slide.url;
      img.alt = t('slideLabel', String(idx + 1));
      stage.appendChild(img);
    }

    stage.append(prevBtn, nextBtn);

    // Alt film şeridi (thumbnail strip)
    const strip = document.createElement('div');
    strip.className = 'thumb-strip';

    this.slides.forEach((s, i) => {
      const thumb = document.createElement('div');
      thumb.className = i === idx ? 'thumb-item active' : 'thumb-item';
      thumb.title = `${t('slideLabel', String(i + 1))}${s.kind === 'video' ? ` (${t('kindVideo')})` : ''}`;

      const thumbImg = document.createElement('img');
      thumbImg.src = s.previewUrl;
      thumbImg.alt = `${i + 1}`;
      thumb.appendChild(thumbImg);

      if (s.kind === 'video') {
        const dot = document.createElement('span');
        dot.className = 'thumb-video-dot';
        dot.appendChild(createPlayIcon());
        thumb.appendChild(dot);
      }

      thumb.addEventListener('click', () => {
        this.activeLightboxIndex = i;
        this.render();
      });

      strip.appendChild(thumb);
    });

    const wrap = document.createElement('div');
    wrap.className = 'lightbox';
    wrap.append(header, stage, strip);
    modal.appendChild(wrap);
  }
}
