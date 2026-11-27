import { CarouselGalleryModal } from '@/lib/carousel-modal';
import {
  detectCarouselHint,
  resolveCarouselSlides,
  resolveImageMedia,
  resolveVideoMedia,
} from '@/lib/dom-resolver';
import { ImageActionsController } from '@/lib/image-actions';
import { MediaStore } from '@/lib/media-store';
import { loadSettings, onSettingsChange, saveSettings } from '@/lib/settings';
import {
  BRIDGE_CHANNEL,
  type BridgeMessage,
  type ExtensionSettings,
  type RuntimeRequest,
  type RuntimeResponse,
} from '@/lib/types';
import { VideoBarController } from '@/lib/video-bar';
import { getClippedVisibleBox } from '@/lib/visibility';

async function sendRuntimeRequest(request: RuntimeRequest): Promise<boolean> {
  try {
    const response = (await browser.runtime.sendMessage(request)) as RuntimeResponse | undefined;
    return Boolean(response?.ok);
  } catch {
    return false;
  }
}

function isInsideContentView(element: Element): boolean {
  // Açık gönderi modalı, akış/tekil gönderi makalesi veya hikayeler içinde olmalı
  if (element.closest('[role="dialog"]')) return true;
  if (element.closest('article')) return true;
  const path = window.location.pathname;
  if (path.startsWith('/stories/') || path.startsWith('/p/') || path.startsWith('/reel')) {
    return true;
  }
  return false;
}

function isEligibleImage(img: HTMLImageElement): boolean {
  if (!img.isConnected) return false;
  const src = img.currentSrc || img.src;
  if (!src || (!src.startsWith('https://') && !src.startsWith('http://'))) return false;

  // Profil / Keşfet ızgarası gibi gönderi bağlantı kartlarını kesin olarak ele
  if (img.closest('a[href*="/p/"], a[href*="/reel/"], a[href*="/reels/"]')) return false;

  // Yalnızca gerçek içerik (akış, modal, tekil gönderi, hikaye) içinde göster
  if (!isInsideContentView(img)) return false;

  // Küçük ikon ve profil fotoğraflarını ele
  const rect = img.getBoundingClientRect();
  if (rect.width < 200 || rect.height < 200) return false;
  if (img.naturalWidth > 0 && img.naturalWidth < 200) return false;

  // Video kapağı olan görselleri ele
  const parent = img.parentElement;
  if (parent?.querySelector('video')) return false;
  const grandParent = parent?.parentElement;
  if (grandParent && grandParent.tagName !== 'ARTICLE' && grandParent.querySelector('video')) {
    const vid = grandParent.querySelector('video');
    if (vid) {
      const vRect = vid.getBoundingClientRect();
      if (Math.abs(vRect.top - rect.top) < 30 && Math.abs(vRect.left - rect.left) < 30) {
        return false;
      }
    }
  }

  return true;
}

export default defineContentScript({
  matches: ['*://www.instagram.com/*'],
  runAt: 'document_idle',
  async main() {
    const store = new MediaStore();
    let settings: ExtensionSettings = await loadSettings();

    const videoBars = new Map<HTMLVideoElement, VideoBarController>();
    const imageActions = new Map<HTMLImageElement, ImageActionsController>();
    const galleryModal = new CarouselGalleryModal({
      onDownload: (url, filename) =>
        sendRuntimeRequest({ type: 'DOWNLOAD_MEDIA', url, filename }),
      onDownloadZip: (archiveName, items) =>
        sendRuntimeRequest({ type: 'DOWNLOAD_ZIP', archiveName, items }),
      onOpenNewTab: (url) =>
        sendRuntimeRequest({ type: 'OPEN_IN_NEW_TAB', url }),
    });

    async function handleOpenGallery(element: Element): Promise<boolean> {
      const result = await resolveCarouselSlides(element, store);
      if (!result || result.slides.length === 0) return false;
      galleryModal.open(result);
      return true;
    }

    // MAIN world'den yakalanan medya verilerini dinle
    window.addEventListener('message', (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as BridgeMessage | undefined;
      if (!data || data.channel !== BRIDGE_CHANNEL || data.type !== 'MEDIA_CAPTURED') return;
      store.addMany(data.items);
      // Yeni karusel/medya verisi geldiğinde mevcut rozet sayılarını anında güncelle
      for (const [video, controller] of videoBars) {
        controller.updateCarouselHint(detectCarouselHint(video, store));
      }
      for (const [img, controller] of imageActions) {
        controller.updateCarouselHint(detectCarouselHint(img, store));
      }
    });

    // MAIN world'e hazır olduğumuzu bildir → sayfa yüklenirken tamponlanan tüm medyalar akıtılsın
    const readyMessage: BridgeMessage = {
      channel: BRIDGE_CHANNEL,
      type: 'BRIDGE_READY',
    };
    window.postMessage(readyMessage, window.location.origin);

    async function handleVideoDownload(video: HTMLVideoElement): Promise<boolean> {
      const resolved = await resolveVideoMedia(video, store);
      if (!resolved) return false;
      return sendRuntimeRequest({
        type: 'DOWNLOAD_MEDIA',
        url: resolved.url,
        filename: resolved.filename,
      });
    }

    async function handleVideoOpenNewTab(video: HTMLVideoElement): Promise<boolean> {
      const resolved = await resolveVideoMedia(video, store);
      if (!resolved) return false;
      return sendRuntimeRequest({
        type: 'OPEN_IN_NEW_TAB',
        url: resolved.url,
      });
    }

    async function handleImageDownload(img: HTMLImageElement): Promise<boolean> {
      const resolved = await resolveImageMedia(img, store);
      if (!resolved) return false;
      return sendRuntimeRequest({
        type: 'DOWNLOAD_MEDIA',
        url: resolved.url,
        filename: resolved.filename,
      });
    }

    async function handleImageOpenNewTab(img: HTMLImageElement): Promise<boolean> {
      const resolved = await resolveImageMedia(img, store);
      if (!resolved) return false;
      return sendRuntimeRequest({
        type: 'OPEN_IN_NEW_TAB',
        url: resolved.url,
      });
    }

    let volumeSaveTimer: number | null = null;
    function handleVolumeChange(volume: number, muted: boolean): void {
      settings = { ...settings, savedVolume: volume, savedMuted: muted };
      if (!settings.rememberVolume) return;
      if (volumeSaveTimer !== null) window.clearTimeout(volumeSaveTimer);
      volumeSaveTimer = window.setTimeout(() => {
        saveSettings({ savedVolume: volume, savedMuted: muted }).catch(() => {});
      }, 250);
    }

    function handlePlaybackRateChange(rate: number): void {
      settings = { ...settings, savedPlaybackRate: rate };
      if (!settings.rememberVolume) return;
      saveSettings({ savedPlaybackRate: rate }).catch(() => {});
    }

    function scanMediaElements(): void {
      // Kopmuş videoları temizle
      for (const [video, controller] of videoBars) {
        if (!video.isConnected) {
          controller.destroy();
          videoBars.delete(video);
        }
      }

      // Kopmuş veya artık uygun olmayan görselleri temizle
      for (const [img, controller] of imageActions) {
        if (!img.isConnected || !isEligibleImage(img)) {
          controller.destroy();
          imageActions.delete(img);
        }
      }

      if (!settings.enabled) {
        galleryModal.close();
        for (const controller of videoBars.values()) controller.destroy();
        videoBars.clear();
        for (const controller of imageActions.values()) controller.destroy();
        imageActions.clear();
        return;
      }

      if (settings.showVideoBar) {
        const videos = document.querySelectorAll<HTMLVideoElement>('video');
        for (const video of videos) {
          let controller = videoBars.get(video);
          if (!controller) {
            controller = new VideoBarController(video, settings, {
              onDownload: handleVideoDownload,
              onOpenNewTab: handleVideoOpenNewTab,
              onOpenGallery: handleOpenGallery,
              onVolumeChange: handleVolumeChange,
              onPlaybackRateChange: handlePlaybackRateChange,
            });
            videoBars.set(video, controller);
          }
          controller.updateCarouselHint(detectCarouselHint(video, store));
        }
      }

      if (settings.showImageButtons) {
        const images = document.querySelectorAll<HTMLImageElement>('img');
        for (const img of images) {
          if (!isEligibleImage(img)) continue;
          let controller = imageActions.get(img);
          if (!controller) {
            controller = new ImageActionsController(img, settings, {
              onDownload: handleImageDownload,
              onOpenNewTab: handleImageOpenNewTab,
              onOpenGallery: handleOpenGallery,
            });
            imageActions.set(img, controller);
          }
          controller.updateCarouselHint(detectCarouselHint(img, store));
        }
      }
    }

    // Konum güncelleme döngüsü (yalnızca aktif öğe varsa rAF tetiklenir)
    let rafPending = false;
    let animateUntil = 0;

    function updateAllPositions(): void {
      for (const controller of videoBars.values()) {
        controller.updatePosition();
      }
      for (const controller of imageActions.values()) {
        controller.updatePosition();
      }
    }

    function schedulePositionUpdate(): void {
      if (rafPending) return;
      rafPending = true;
      window.requestAnimationFrame(() => {
        rafPending = false;
        updateAllPositions();
        if (performance.now() < animateUntil) {
          schedulePositionUpdate();
        }
      });
    }

    function animatePositionsFor(durationMs: number): void {
      const target = performance.now() + durationMs;
      if (target > animateUntil) {
        animateUntil = target;
      }
      schedulePositionUpdate();
    }

    let scanTimer: number | null = null;
    function scheduleScan(): void {
      if (scanTimer !== null) return;
      scanTimer = window.setTimeout(() => {
        scanTimer = null;
        scanMediaElements();
        schedulePositionUpdate();
      }, 120);
    }

    const observer = new MutationObserver(() => {
      scheduleScan();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['src'],
    });

    function isEditableTarget(target: EventTarget | null): boolean {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
    }

    function findPrimaryVisibleMedia(): HTMLVideoElement | HTMLImageElement | null {
      const centerY = window.innerHeight / 2;
      let bestEl: HTMLVideoElement | HTMLImageElement | null = null;
      let bestScore = -1;

      const consider = (el: HTMLVideoElement | HTMLImageElement, bonus: number): void => {
        const box = getClippedVisibleBox(el);
        if (!box || box.width < 160 || box.height < 140 || box.visibleWidthRatio < 0.6) return;
        const elCenterY = (box.top + box.bottom) / 2;
        const dist = Math.abs(elCenterY - centerY);
        const score = bonus + box.width * box.height - dist * 400;
        if (score > bestScore) {
          bestScore = score;
          bestEl = el;
        }
      };

      for (const video of videoBars.keys()) {
        consider(video, video.paused ? 50_000 : 120_000);
      }
      for (const img of imageActions.keys()) {
        consider(img, 0);
      }
      return bestEl;
    }

    window.addEventListener('keydown', (e: KeyboardEvent) => {
      if (!settings.enabled || !settings.keyboardShortcuts || galleryModal.isOpen()) return;
      if (e.ctrlKey || e.metaKey || e.altKey || isEditableTarget(e.target)) return;

      const key = e.key.toLowerCase();
      if (!['arrowleft', 'arrowright', 'm', 'g', 'd'].includes(key)) return;

      const active = findPrimaryVisibleMedia();
      if (!active) return;

      if (active instanceof HTMLVideoElement && (key === 'arrowleft' || key === 'arrowright')) {
        if (!Number.isFinite(active.duration) || active.duration <= 0) return;
        e.preventDefault();
        const delta = key === 'arrowright' ? 5 : -5;
        active.currentTime = Math.max(0, Math.min(active.duration, active.currentTime + delta));
        return;
      }

      if (active instanceof HTMLVideoElement && key === 'm') {
        e.preventDefault();
        active.muted = !active.muted;
        handleVolumeChange(active.volume, active.muted);
        return;
      }

      if (key === 'g') {
        const hint = detectCarouselHint(active, store);
        if (!hint.isCarousel) return;
        e.preventDefault();
        handleOpenGallery(active).catch(() => {});
        return;
      }

      if (key === 'd') {
        e.preventDefault();
        if (active instanceof HTMLVideoElement) {
          handleVideoDownload(active).catch(() => {});
        } else {
          handleImageDownload(active).catch(() => {});
        }
      }
    });

    window.addEventListener('popstate', () => {
      galleryModal.close();
      scheduleScan();
    });

    window.addEventListener('scroll', schedulePositionUpdate, { passive: true, capture: true });
    window.addEventListener('resize', schedulePositionUpdate, { passive: true });
    document.addEventListener('load', scheduleScan, true);
    document.addEventListener('transitionrun', () => animatePositionsFor(450), true);
    document.addEventListener('transitionend', () => schedulePositionUpdate(), true);
    document.addEventListener('click', () => animatePositionsFor(450), true);

    // Ayar değişikliklerini canlı uygula
    onSettingsChange((next) => {
      settings = next;
      for (const controller of videoBars.values()) {
        controller.updateSettings(next);
      }
      for (const controller of imageActions.values()) {
        controller.updateSettings(next);
      }
      scanMediaElements();
      schedulePositionUpdate();
    });

    // İlk tarama
    scanMediaElements();
    schedulePositionUpdate();
  },
});
