import { extractMediaFromPayload } from './instagram-parser';
import { MediaStore } from './media-store';
import {
  BRIDGE_CHANNEL,
  type BridgeMessage,
  type CapturedMediaItem,
  type MediaKind,
  type ResolvedMedia,
} from './types';

function sanitizePart(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60);
}

function guessExtension(url: string, kind: MediaKind): string {
  try {
    const pathname = new URL(url).pathname.toLowerCase();
    if (kind === 'video') {
      if (pathname.endsWith('.webm')) return 'webm';
      return 'mp4';
    }
    if (pathname.endsWith('.png')) return 'png';
    if (pathname.endsWith('.webp')) return 'webp';
    if (pathname.endsWith('.heic')) return 'heic';
    return 'jpg';
  } catch {
    return kind === 'video' ? 'mp4' : 'jpg';
  }
}

export function buildFilename(params: {
  kind: MediaKind;
  url: string;
  username?: string;
  code?: string;
  id?: string;
}): string {
  const parts = ['instagram'];
  if (params.username) parts.push(sanitizePart(params.username));
  if (params.code) {
    parts.push(sanitizePart(params.code));
  } else if (params.id) {
    parts.push(sanitizePart(params.id));
  } else {
    parts.push(String(Date.now()));
  }
  const ext = guessExtension(params.url, params.kind);
  return `${parts.filter(Boolean).join('_')}.${ext}`;
}

export function pickHighestSrcsetUrl(img: HTMLImageElement): string | null {
  const srcset = img.getAttribute('srcset');
  if (srcset) {
    let bestUrl: string | null = null;
    let bestWidth = -1;
    const entries = srcset.split(',');
    for (const entry of entries) {
      const trimmed = entry.trim();
      if (!trimmed) continue;
      const [url, descriptor] = trimmed.split(/\s+/);
      if (!url || (!url.startsWith('https://') && !url.startsWith('http://'))) continue;
      const width = descriptor?.endsWith('w') ? Number.parseInt(descriptor, 10) : 0;
      if (width > bestWidth) {
        bestWidth = width;
        bestUrl = url;
      }
    }
    if (bestUrl) return bestUrl;
  }

  const direct = img.currentSrc || img.src;
  if (direct && (direct.startsWith('https://') || direct.startsWith('http://'))) {
    return direct;
  }
  return null;
}

function extractContextFromDom(element: Element): {
  code?: string;
  storyId?: string;
  username?: string;
} {
  const container =
    element.closest('article') ??
    element.closest('[role="dialog"]') ??
    element.closest('section') ??
    document.body;

  let code: string | undefined;
  let storyId: string | undefined;
  let username: string | undefined;

  // 1. Mevcut sayfa URL'sinden çıkarım (/p/CODE/ ve /kullanici/p/CODE/ dahil)
  const path = window.location.pathname;
  const postMatch = path.match(/(?:^|\/)(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/);
  if (postMatch?.[1]) {
    code = postMatch[1];
  }
  const storyMatch = path.match(/^\/stories\/([^/]+)\/(\d+)/);
  if (storyMatch) {
    username = storyMatch[1];
    storyId = storyMatch[2];
  }

  // 2. Kapsayıcı içindeki bağlantılardan gönderi kodu ve kullanıcı adı
  if (container) {
    const links = container.querySelectorAll<HTMLAnchorElement>('a[href]');
    for (const link of links) {
      const href = link.getAttribute('href') ?? '';
      if (!code) {
        const m = href.match(/(?:^|\/)(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/);
        if (m?.[1]) code = m[1];
      }
      if (!username) {
        const u = href.match(/^\/([A-Za-z0-9._]{1,30})\/?$/);
        if (
          u?.[1] &&
          !['explore', 'reels', 'direct', 'stories', 'accounts', 'p', 'reel'].includes(u[1])
        ) {
          username = u[1];
        }
      }
      if (code && username) break;
    }
  }

  return { code, storyId, username };
}

function probeElementInMainWorld(
  element: Element,
  timeoutMs = 450,
): Promise<{ item: CapturedMediaItem | null; carouselItems: CapturedMediaItem[] }> {
  return new Promise((resolve) => {
    const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const probeId = `p_${Math.random().toString(36).slice(2, 10)}`;
    element.setAttribute('data-ilb-probe', probeId);

    let done = false;
    const finish = (result: { item: CapturedMediaItem | null; carouselItems: CapturedMediaItem[] }): void => {
      if (done) return;
      done = true;
      window.removeEventListener('message', onMessage);
      clearTimeout(timer);
      element.removeAttribute('data-ilb-probe');
      resolve(result);
    };

    const onMessage = (event: MessageEvent): void => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as BridgeMessage | undefined;
      if (
        !data ||
        data.channel !== BRIDGE_CHANNEL ||
        data.type !== 'PROBE_ELEMENT_RESPONSE' ||
        data.requestId !== requestId
      ) {
        return;
      }
      finish({
        item: data.item,
        carouselItems: data.carouselItems ?? [],
      });
    };

    const timer = window.setTimeout(() => finish({ item: null, carouselItems: [] }), timeoutMs);
    window.addEventListener('message', onMessage);

    const request: BridgeMessage = {
      channel: BRIDGE_CHANNEL,
      type: 'PROBE_ELEMENT_REQUEST',
      requestId,
      probeId,
    };
    window.postMessage(request, window.location.origin);
  });
}

function toResolvedMedia(item: CapturedMediaItem): ResolvedMedia {
  return {
    url: item.url,
    kind: item.kind,
    id: item.id,
    code: item.code ?? item.parentCode,
    username: item.username,
    filename: buildFilename({
      kind: item.kind,
      url: item.url,
      username: item.username,
      code: item.code ?? item.parentCode,
      id: item.id,
    }),
  };
}

export async function resolveVideoMedia(
  video: HTMLVideoElement,
  store: MediaStore,
): Promise<ResolvedMedia | null> {
  const ctx = extractContextFromDom(video);

  // 1. Doğrudan HTTP(S) kaynak varsa (blob değilse)
  const directSrc = video.currentSrc || video.src;
  if (directSrc && (directSrc.startsWith('https://') || directSrc.startsWith('http://'))) {
    const storeHit = store.findByCdnUrl(directSrc, 'video');
    if (storeHit) return toResolvedMedia(storeHit);
    return {
      url: directSrc,
      kind: 'video',
      code: ctx.code,
      username: ctx.username,
      filename: buildFilename({
        kind: 'video',
        url: directSrc,
        username: ctx.username,
        code: ctx.code,
        id: ctx.storyId,
      }),
    };
  }

  // 2. Video poster görseli üzerinden eşleştirme
  if (video.poster) {
    const posterHit = store.findByCdnUrl(video.poster, 'video');
    if (posterHit) return toResolvedMedia(posterHit);
  }

  // 3. Video kapsayıcısının yanındaki kapak <img> üzerinden eşleştirme
  const parent = video.parentElement;
  if (parent) {
    const siblingImgs = parent.querySelectorAll<HTMLImageElement>('img[src]');
    for (const img of siblingImgs) {
      const hit = store.findByCdnUrl(img.currentSrc || img.src, 'video');
      if (hit) return toResolvedMedia(hit);
    }
  }

  // 4. React Fiber üzerinden anlık çözümleme (en kesin yöntem, özellikle karusel ve reels için)
  const probed = await probeElementInMainWorld(video);
  if (probed.carouselItems.length > 0) {
    store.addMany(probed.carouselItems);
  }
  if (probed.item && probed.item.kind === 'video') {
    store.add(probed.item);
    return toResolvedMedia(probed.item);
  }

  // 5. Hikaye ID veya gönderi shortcode ile depodan eşleştirme
  if (ctx.storyId) {
    const storyHit = store.findById(ctx.storyId);
    if (storyHit && storyHit.kind === 'video') return toResolvedMedia(storyHit);
  }

  if (ctx.code) {
    const codeHit = store.findByCode(ctx.code, 'video');
    if (codeHit) return toResolvedMedia(codeHit);
  }

  if (ctx.username) {
    const userHit = store.findLatestByUsername(ctx.username, 'video');
    if (userHit) return toResolvedMedia(userHit);
  }

  return null;
}

export async function resolveImageMedia(
  img: HTMLImageElement,
  store: MediaStore,
): Promise<ResolvedMedia | null> {
  const ctx = extractContextFromDom(img);
  const currentUrl = pickHighestSrcsetUrl(img);

  if (currentUrl) {
    const storeHit = store.findByCdnUrl(currentUrl, 'image');
    if (storeHit) return toResolvedMedia(storeHit);
  }

  // React Fiber'dan daha yüksek çözünürlüklü orijinal URL var mı kontrol et
  const probed = await probeElementInMainWorld(img, 250);
  if (probed.carouselItems.length > 0) {
    store.addMany(probed.carouselItems);
  }
  if (probed.item && probed.item.kind === 'image') {
    store.add(probed.item);
    return toResolvedMedia(probed.item);
  }

  if (currentUrl) {
    return {
      url: currentUrl,
      kind: 'image',
      code: ctx.code,
      username: ctx.username,
      filename: buildFilename({
        kind: 'image',
        url: currentUrl,
        username: ctx.username,
        code: ctx.code,
        id: ctx.storyId,
      }),
    };
  }

  return null;
}

export interface CarouselSlide {
  index: number;
  kind: MediaKind;
  url: string;
  previewUrl: string;
  filename: string;
  username?: string;
  code?: string;
}

export interface CarouselHint {
  isCarousel: boolean;
  /** Kesin sayı biliniyorsa >= 2, yalnızca DOM ipucu varsa 0 */
  count: number;
}

/**
 * Öğenin bir karusel gönderisine ait olup olmadığını hızlı ve senkron kontrol eder.
 */
export function detectCarouselHint(element: Element, store: MediaStore): CarouselHint {
  // Hikayelerde karusel galerisi gösterilmez
  if (window.location.pathname.startsWith('/stories/')) {
    return { isCarousel: false, count: 0 };
  }

  // 1. Store'da CDN URL veya gönderi koduyla 2+ slayt varsa kesin sayı dön
  if (element instanceof HTMLImageElement) {
    const src = element.currentSrc || element.src;
    if (src) {
      const group = store.getCarouselByCdnUrl(src);
      if (group.length >= 2) return { isCarousel: true, count: group.length };
    }
  } else if (element instanceof HTMLVideoElement) {
    const src = element.poster || element.currentSrc || element.src;
    if (src && !src.startsWith('blob:')) {
      const group = store.getCarouselByCdnUrl(src);
      if (group.length >= 2) return { isCarousel: true, count: group.length };
    }
  }

  const ctx = extractContextFromDom(element);
  if (ctx.code) {
    const group = store.getAllByCode(ctx.code);
    if (group.length >= 2) return { isCarousel: true, count: group.length };
  }

  // 2. DOM ipucu: öğe bir karusel listesi (ul > li) veya ileri/geri okları içeren kapsayıcıda mı?
  const list = element.closest('ul');
  if (list && list.querySelectorAll(':scope > li').length >= 2) {
    return { isCarousel: true, count: 0 };
  }

  const container = element.closest('article') ?? element.closest('[role="dialog"]');
  if (container) {
    const nextOrPrevBtn = container.querySelector(
      'button[aria-label="Next"], button[aria-label="Go Back"], button[aria-label="İleri"], button[aria-label="Geri"], button[aria-label="Sonraki"], button[aria-label="Önceki"]',
    );
    if (nextOrPrevBtn) {
      return { isCarousel: true, count: 0 };
    }

    // Kapsayıcı içinde birden fazla medya slaytı taşıyan karusel listesi var mı?
    const carouselList = container.querySelector('ul');
    if (carouselList && carouselList.querySelectorAll(':scope > li').length >= 2) {
      return { isCarousel: true, count: 0 };
    }
  }

  return { isCarousel: false, count: 0 };
}

function toCarouselSlides(items: CapturedMediaItem[]): CarouselSlide[] {
  const sorted = [...items].sort((a, b) => (a.carouselIndex ?? 0) - (b.carouselIndex ?? 0));
  return sorted.map((item, idx) => {
    const num = (item.carouselIndex ?? idx) + 1;
    const baseName = buildFilename({
      kind: item.kind,
      url: item.url,
      username: item.username,
      code: item.code ?? item.parentCode,
      id: item.id,
    });
    const dot = baseName.lastIndexOf('.');
    const filename =
      dot > 0
        ? `${baseName.slice(0, dot)}_s${num}${baseName.slice(dot)}`
        : `${baseName}_s${num}`;

    return {
      index: idx,
      kind: item.kind,
      url: item.url,
      previewUrl: item.posterUrl ?? item.url,
      filename,
      username: item.username,
      code: item.code ?? item.parentCode,
    };
  });
}

/**
 * Bir karusel gönderisindeki tüm slaytları (fotoğraf + video) sırasıyla çözer.
 */
/**
 * Gönderi kodu biliniyorsa ancak Store/Fiber'da tüm karusel slaytları henüz yoksa
 * gönderi sayfasından gömülü JSON verisini çekerek eksiksiz karusel listesini alır.
 */
async function fetchCarouselByShortcode(
  code: string,
  store: MediaStore,
): Promise<CapturedMediaItem[]> {
  try {
    const response = await fetch(`https://www.instagram.com/p/${encodeURIComponent(code)}/`, {
      credentials: 'include',
    });
    if (!response.ok) return [];
    const html = await response.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const scripts = doc.querySelectorAll('script[type="application/json"]');
    for (const script of scripts) {
      const text = script.textContent;
      if (!text || (!text.includes('carousel_media') && !text.includes('edge_sidecar_to_children'))) {
        continue;
      }
      try {
        const parsed: unknown = JSON.parse(text);
        const extracted = extractMediaFromPayload(parsed, 'post');
        if (extracted.length > 0) {
          store.addMany(extracted);
        }
      } catch {
        // yoksay
      }
    }
    return store.getAllByCode(code);
  } catch {
    return [];
  }
}

export async function resolveCarouselSlides(
  element: Element,
  store: MediaStore,
): Promise<{ slides: CarouselSlide[]; username?: string; code?: string } | null> {
  const ctx = extractContextFromDom(element);
  const container = element.closest('article') ?? element.closest('[role="dialog"]');
  const list = element.closest('ul') ?? container?.querySelector('ul') ?? null;

  const tryGroup = (group: CapturedMediaItem[]) => {
    if (group.length < 2) return null;
    const slides = toCarouselSlides(group);
    return {
      slides,
      username: slides[0]?.username ?? ctx.username,
      code: slides[0]?.code ?? ctx.code,
    };
  };

  // 1. Öğenin kendi CDN URL'si veya video poster'ı üzerinden Store eşleştirmesi
  if (element instanceof HTMLImageElement) {
    const src = element.currentSrc || element.src;
    if (src) {
      const found = tryGroup(store.getCarouselByCdnUrl(src));
      if (found) return found;
    }
  } else if (element instanceof HTMLVideoElement) {
    const candidates = [element.poster, element.currentSrc, element.src];
    for (const src of candidates) {
      if (src && !src.startsWith('blob:')) {
        const found = tryGroup(store.getCarouselByCdnUrl(src));
        if (found) return found;
      }
    }
  }

  // 2. Store'da shortcode üzerinden
  if (ctx.code) {
    const found = tryGroup(store.getAllByCode(ctx.code));
    if (found) return found;
  }

  // 3. Karusel listesi veya kapsayıcı içindeki herhangi bir kapak/slayt görseli üzerinden Store eşleştirmesi
  const searchScope = list ?? container;
  if (searchScope) {
    const scopeImgs = searchScope.querySelectorAll<HTMLImageElement>('img[src]');
    for (const img of scopeImgs) {
      const src = img.currentSrc || img.src;
      if (!src) continue;
      const found = tryGroup(store.getCarouselByCdnUrl(src));
      if (found) return found;
    }
  }

  // 4. React Fiber üzerinden tüm karusel verisini çek (derin tarama)
  const probeTargets: Element[] = [element];
  if (list && list !== element) probeTargets.push(list);
  if (container && container !== element && container !== list) probeTargets.push(container);

  let discoveredCode = ctx.code;
  for (const target of probeTargets) {
    const probed = await probeElementInMainWorld(target, 650);
    if (probed.carouselItems.length >= 2) {
      store.addMany(probed.carouselItems);
      const found = tryGroup(probed.carouselItems);
      if (found) return found;
    }
    if (probed.item) {
      store.add(probed.item);
      const itemCode = probed.item.parentCode ?? probed.item.code;
      if (itemCode) {
        discoveredCode = discoveredCode ?? itemCode;
        const found = tryGroup(store.getAllByCode(itemCode));
        if (found) return found;
      }
    }
  }

  // 5. Gönderi shortcode'u biliniyorsa gönderi sayfasından tam karusel verisini çek
  if (discoveredCode) {
    const fetched = await fetchCarouselByShortcode(discoveredCode, store);
    const found = tryGroup(fetched);
    if (found) return found;
  }

  // 5. Son çare: DOM içindeki yüklü karusel slaytlarını (video + görsel) topla
  if (list) {
    const seen = new Set<string>();
    const domSlides: CarouselSlide[] = [];

    const videos = list.querySelectorAll<HTMLVideoElement>('video');
    for (const vid of videos) {
      const resolved = await resolveVideoMedia(vid, store);
      if (!resolved || seen.has(resolved.url)) continue;
      seen.add(resolved.url);
      const idx = domSlides.length;
      domSlides.push({
        index: idx,
        kind: 'video',
        url: resolved.url,
        previewUrl: vid.poster || resolved.url,
        filename: resolved.filename,
        username: resolved.username ?? ctx.username,
        code: resolved.code ?? ctx.code,
      });
    }

    const imgs = list.querySelectorAll<HTMLImageElement>('img[src]');
    for (const img of imgs) {
      const url = pickHighestSrcsetUrl(img);
      if (!url || seen.has(url)) continue;
      if (img.naturalWidth > 0 && img.naturalWidth < 180) continue;
      seen.add(url);
      const idx = domSlides.length;
      domSlides.push({
        index: idx,
        kind: 'image',
        url,
        previewUrl: url,
        filename: buildFilename({
          kind: 'image',
          url,
          username: ctx.username,
          code: ctx.code ? `${ctx.code}_s${idx + 1}` : undefined,
        }),
        username: ctx.username,
        code: ctx.code,
      });
    }
    if (domSlides.length >= 2) {
      return { slides: domSlides, username: ctx.username, code: ctx.code };
    }
  }

  return null;
}
