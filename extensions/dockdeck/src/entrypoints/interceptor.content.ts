import { extractMediaFromPayload } from '@/lib/instagram-parser';
import {
  BRIDGE_CHANNEL,
  type BridgeMessage,
  type CapturedMediaItem,
  type MediaSourceType,
} from '@/lib/types';

export default defineContentScript({
  matches: ['*://www.instagram.com/*'],
  world: 'MAIN',
  runAt: 'document_start',
  main() {
    const globalKey = '__dockdeck_main_installed__';
    if ((window as unknown as Record<string, unknown>)[globalKey]) return;
    (window as unknown as Record<string, unknown>)[globalKey] = true;

    const MAX_BUFFER = 800;
    const bufferedItems: CapturedMediaItem[] = [];
    let bridgeReady = false;

    function postItems(items: CapturedMediaItem[]): void {
      if (items.length === 0) return;
      const message: BridgeMessage = {
        channel: BRIDGE_CHANNEL,
        type: 'MEDIA_CAPTURED',
        items,
      };
      window.postMessage(message, window.location.origin);
    }

    function emitMedia(items: CapturedMediaItem[]): void {
      if (items.length === 0) return;
      // İzole betik henüz hazır değilse tamponda biriktir, hazırsa doğrudan gönder
      for (const item of items) {
        bufferedItems.push(item);
      }
      if (bufferedItems.length > MAX_BUFFER) {
        bufferedItems.splice(0, bufferedItems.length - MAX_BUFFER);
      }
      if (bridgeReady) {
        postItems(items);
      }
    }

    function guessSourceFromUrl(url: string): MediaSourceType {
      if (url.includes('reels_media') || url.includes('stories')) return 'story';
      if (url.includes('clips')) return 'reel';
      if (url.includes('feed')) return 'feed';
      return 'unknown';
    }

    function shouldInspectUrl(url: string): boolean {
      return (
        url.includes('/graphql') ||
        url.includes('/api/v1/') ||
        url.includes('/ajax/') ||
        url.includes('query_hash')
      );
    }

    function parseAndEmitText(text: string, url: string): void {
      if (!text || text.length < 40) return;
      const cleaned = text.startsWith('for (;;);') ? text.slice(9) : text;
      const sourceType = guessSourceFromUrl(url);

      const tryParse = (chunk: string): void => {
        const trimmed = chunk.trim();
        if (!trimmed || (trimmed[0] !== '{' && trimmed[0] !== '[')) return;
        try {
          const parsed: unknown = JSON.parse(trimmed);
          const items = extractMediaFromPayload(parsed, sourceType);
          emitMedia(items);
        } catch {
          // Geçersiz JSON parçası yoksayılır
        }
      };

      try {
        const parsed: unknown = JSON.parse(cleaned);
        const items = extractMediaFromPayload(parsed, sourceType);
        emitMedia(items);
      } catch {
        // Instagram GraphQL yanıtları birden fazla JSON satırı (NDJSON) içerebilir
        const lines = cleaned.split('\n');
        if (lines.length > 1 && lines.length <= 500) {
          for (const line of lines) {
            tryParse(line);
          }
        }
      }
    }

    // 1. window.fetch kancası
    const originalFetch = window.fetch.bind(window);
    window.fetch = async function patchedFetch(
      input: RequestInfo | URL,
      init?: RequestInit,
    ): Promise<Response> {
      const response = await originalFetch(input, init);
      try {
        const requestUrl =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.href
              : input.url;

        if (requestUrl && shouldInspectUrl(requestUrl)) {
          const contentType = response.headers.get('content-type') ?? '';
          if (contentType.includes('json') || contentType.includes('text') || contentType === '') {
            const clone = response.clone();
            clone
              .text()
              .then((text) => parseAndEmitText(text, requestUrl))
              .catch(() => {});
          }
        }
      } catch {
        // Sayfa isteğini asla kesintiye uğratma
      }
      return response;
    };

    // 2. XMLHttpRequest kancası
    const originalOpen = XMLHttpRequest.prototype.open;
    const originalSend = XMLHttpRequest.prototype.send;
    const xhrUrls = new WeakMap<XMLHttpRequest, string>();

    XMLHttpRequest.prototype.open = function patchedOpen(
      this: XMLHttpRequest,
      method: string,
      url: string | URL,
      async?: boolean,
      username?: string | null,
      password?: string | null,
    ): void {
      try {
        xhrUrls.set(this, typeof url === 'string' ? url : url.href);
      } catch {
        // yoksay
      }
      return originalOpen.call(this, method, url, async ?? true, username ?? null, password ?? null);
    };

    XMLHttpRequest.prototype.send = function patchedSend(
      this: XMLHttpRequest,
      body?: Document | XMLHttpRequestBodyInit | null,
    ): void {
      const targetUrl = xhrUrls.get(this) ?? '';
      if (targetUrl && shouldInspectUrl(targetUrl)) {
        this.addEventListener('load', () => {
          try {
            if (this.responseType === '' || this.responseType === 'text') {
              parseAndEmitText(this.responseText, targetUrl);
            }
          } catch {
            // yoksay
          }
        });
      }
      return originalSend.call(this, body);
    };

    // 3. SSR / Hydration JSON betiklerini tara (ilk yüklenen ve sonradan eklenenler dahil)
    const scannedScripts = new WeakSet<Element>();
    function scanEmbeddedJsonScripts(): void {
      const scripts = document.querySelectorAll('script[type="application/json"]');
      for (const script of scripts) {
        if (scannedScripts.has(script)) continue;
        scannedScripts.add(script);
        const text = script.textContent;
        if (
          !text ||
          (!text.includes('video_versions') &&
            !text.includes('image_versions2') &&
            !text.includes('carousel_media') &&
            !text.includes('display_url'))
        ) {
          continue;
        }
        parseAndEmitText(text, window.location.href);
      }
    }

    const startScriptWatcher = (): void => {
      scanEmbeddedJsonScripts();
      setTimeout(scanEmbeddedJsonScripts, 1200);
      setTimeout(scanEmbeddedJsonScripts, 3000);
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startScriptWatcher);
    } else {
      startScriptWatcher();
    }

    // 4. React Fiber üzerinden anlık öğe ve karusel çözümleme isteği
    function probeElementViaReactFiber(
      element: Element,
    ): { item: CapturedMediaItem | null; carouselItems: CapturedMediaItem[] } {
      const keys = Object.keys(element);
      const fiberKey = keys.find(
        (k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$'),
      );
      if (!fiberKey) return { item: null, carouselItems: [] };

      let fiber = (element as unknown as Record<string, unknown>)[fiberKey] as
        | { memoizedProps?: unknown; return?: unknown }
        | null
        | undefined;

      let bestItem: CapturedMediaItem | null = null;
      let bestCarousel: CapturedMediaItem[] = [];
      const preferVideo = element.tagName === 'VIDEO';
      let steps = 0;

      while (fiber && steps < 65) {
        const props = fiber.memoizedProps;
        if (props && typeof props === 'object') {
          const items = extractMediaFromPayload(props, 'unknown');
          if (items.length > 0) {
            if (!bestItem) {
              bestItem =
                items.find((i) => i.kind === (preferVideo ? 'video' : 'image')) ?? items[0] ?? null;
            }
            const carouselOnly = items.filter((i) => i.carouselIndex !== undefined);
            if (carouselOnly.length > bestCarousel.length) {
              bestCarousel = carouselOnly.sort(
                (a, b) => (a.carouselIndex ?? 0) - (b.carouselIndex ?? 0),
              );
            }
            if (bestItem && bestCarousel.length >= 2) break;
          }
        }
        fiber = fiber.return as { memoizedProps?: unknown; return?: unknown } | null | undefined;
        steps += 1;
      }

      return { item: bestItem, carouselItems: bestCarousel };
    }

    window.addEventListener('message', (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as BridgeMessage | undefined;
      if (!data || data.channel !== BRIDGE_CHANNEL) return;

      if (data.type === 'BRIDGE_READY') {
        bridgeReady = true;
        scanEmbeddedJsonScripts();
        if (bufferedItems.length > 0) {
          postItems([...bufferedItems]);
        }
        return;
      }

      if (data.type === 'PROBE_ELEMENT_REQUEST') {
        const el = document.querySelector(`[data-ilb-probe="${CSS.escape(data.probeId)}"]`);
        let item: CapturedMediaItem | null = null;
        let carouselItems: CapturedMediaItem[] = [];
        if (el) {
          try {
            const probed = probeElementViaReactFiber(el);
            item = probed.item;
            carouselItems = probed.carouselItems;
          } catch {
            item = null;
            carouselItems = [];
          }
        }

        const response: BridgeMessage = {
          channel: BRIDGE_CHANNEL,
          type: 'PROBE_ELEMENT_RESPONSE',
          requestId: data.requestId,
          item,
          carouselItems: carouselItems.length >= 2 ? carouselItems : undefined,
        };
        window.postMessage(response, window.location.origin);
      }
    });
  },
});
