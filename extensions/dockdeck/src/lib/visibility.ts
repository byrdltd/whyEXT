export type SurfaceKind = 'story' | 'reel' | 'feed';

export interface VisibleBox {
  /** Öğenin kırpılmamış ham koordinatı */
  rect: DOMRect;
  /** Üst overflow:hidden/clip kapsayıcıları ve ekran ile kesiştirilmiş görünür kutu */
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
  /** Görünür genişliğin öğe genişliğine oranı (0..1) */
  visibleWidthRatio: number;
  /** Görünür yüksekliğin öğe yüksekliğine oranı (0..1) */
  visibleHeightRatio: number;
  /** Sabit (dialog/story) katmanda mı yoksa belge akışında mı? */
  isFixedContext: boolean;
  /** Instagram görünüm türü */
  surface: SurfaceKind;
}

/**
 * Sayfada açık ve görünür bir medya modalı (dialog) varsa en üsttekini döndürür.
 */
export function getActiveMediaDialog(): Element | null {
  const dialogs = document.querySelectorAll('[role="dialog"]');
  for (let i = dialogs.length - 1; i >= 0; i--) {
    const dialog = dialogs[i];
    if (!dialog) continue;
    const rect = dialog.getBoundingClientRect();
    if (rect.width >= 240 && rect.height >= 240) {
      if (dialog.querySelector('video, img')) {
        return dialog;
      }
    }
  }
  return null;
}

function detectSurface(): SurfaceKind {
  const path = window.location.pathname;
  if (path.startsWith('/stories/')) return 'story';
  if (path.startsWith('/reels/') || path.startsWith('/reel/')) return 'reel';
  return 'feed';
}

/**
 * Sağ üst köşede (özellikle akıştaki Reels veya Hikayelerde) Instagram'ın
 * kendi başlık / üç nokta ("...") / ses düğmesiyle çakışma olup olmadığını
 * gerçek piksel geometrisiyle kontrol eder ve güvenli üst boşluğu döndürür.
 */
export function computeSafeTopOffset(element: Element, box: VisibleBox): number {
  if (box.surface === 'story') return 66;

  const container = element.closest('article') ?? element.closest('[role="dialog"]');
  if (!container) return 10;

  // Sağ üst köşede (box.top..box.top+54, box.right-72..box.right) yerleşik Instagram düğmesi var mı?
  const candidates = container.querySelectorAll('button, [role="button"]');
  for (const btn of candidates) {
    const r = btn.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0 || r.width > 80 || r.height > 80) continue;
    const overlapsTopBand = r.bottom > box.top + 2 && r.top < box.top + 54;
    const overlapsRightCorner = r.right > box.right - 72 && r.left < box.right + 4;
    if (overlapsTopBand && overlapsRightCorner) {
      return Math.max(42, Math.round(r.bottom - box.top + 4));
    }
  }

  return 10;
}

/**
 * Öğenin üst kapsayıcılarındaki overflow kırpmalarını, açık modal önceliğini
 * ve pencere sınırlarını hesaba katarak gerçekten görünür dikdörtgeni hesaplar.
 */
export function getClippedVisibleBox(element: Element): VisibleBox | null {
  if (!element.isConnected) return null;

  // Açık bir gönderi modalı varsa yalnızca modal içindeki öğeler görünür sayılır
  const activeDialog = getActiveMediaDialog();
  if (activeDialog && !activeDialog.contains(element)) {
    return null;
  }

  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;

  let left = Math.max(0, rect.left);
  let top = Math.max(0, rect.top);
  let right = Math.min(window.innerWidth, rect.right);
  let bottom = Math.min(window.innerHeight, rect.bottom);

  if (right <= left || bottom <= top) return null;

  let parent = element.parentElement;
  let depth = 0;

  while (parent && parent !== document.documentElement && depth < 18) {
    const style = window.getComputedStyle(parent);

    if (
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      Number.parseFloat(style.opacity) < 0.08
    ) {
      return null;
    }

    const ox = style.overflowX;
    const oy = style.overflowY;
    const clipsX = ox === 'hidden' || ox === 'clip' || ox === 'scroll' || ox === 'auto';
    const clipsY = oy === 'hidden' || oy === 'clip' || oy === 'scroll' || oy === 'auto';

    if (clipsX || clipsY) {
      const pRect = parent.getBoundingClientRect();
      if (clipsX) {
        left = Math.max(left, pRect.left);
        right = Math.min(right, pRect.right);
      }
      if (clipsY) {
        top = Math.max(top, pRect.top);
        bottom = Math.min(bottom, pRect.bottom);
      }
      if (right <= left || bottom <= top) return null;
    }

    parent = parent.parentElement;
    depth += 1;
  }

  const width = right - left;
  const height = bottom - top;
  const surface = detectSurface();
  const isFixedContext = Boolean(activeDialog) || surface === 'story' || surface === 'reel';

  return {
    rect,
    left,
    top,
    right,
    bottom,
    width,
    height,
    visibleWidthRatio: width / rect.width,
    visibleHeightRatio: height / rect.height,
    isFixedContext,
    surface,
  };
}
