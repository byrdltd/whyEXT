import { extractMediaKeyFromCdnUrl } from './instagram-parser.ts';
import type { CapturedMediaItem, MediaKind } from './types';

const MAX_ITEMS = 1500;

export class MediaStore {
  private byId = new Map<string, CapturedMediaItem>();
  private byCode = new Map<string, CapturedMediaItem[]>();
  private byCdnKey = new Map<string, CapturedMediaItem>();
  private order: string[] = [];

  addMany(items: CapturedMediaItem[]): void {
    for (const item of items) {
      this.add(item);
    }
  }

  add(item: CapturedMediaItem): void {
    const existing = this.byId.get(item.id);
    const merged: CapturedMediaItem = existing
      ? {
          ...existing,
          ...item,
          username: item.username ?? existing.username,
          code: item.code ?? existing.code,
          posterUrl: item.posterUrl ?? existing.posterUrl,
        }
      : item;

    this.byId.set(merged.id, merged);

    if (!existing) {
      this.order.push(merged.id);
    }

    const codeKey = merged.code ?? merged.parentCode;
    if (codeKey) {
      const list = this.byCode.get(codeKey) ?? [];
      const idx = list.findIndex((x) => x.id === merged.id);
      if (idx >= 0) {
        list[idx] = merged;
      } else {
        list.push(merged);
      }
      this.byCode.set(codeKey, list);
    }

    const urlKey = extractMediaKeyFromCdnUrl(merged.url);
    if (urlKey) {
      this.byCdnKey.set(urlKey, merged);
    }

    if (merged.posterUrl) {
      const posterKey = extractMediaKeyFromCdnUrl(merged.posterUrl);
      if (posterKey) {
        // Video kapak görseli anahtarı da doğrudan videoya işaret etsin
        this.byCdnKey.set(posterKey, merged);
      }
    }

    this.evictIfNeeded();
  }

  findById(id: string): CapturedMediaItem | null {
    return this.byId.get(id) ?? null;
  }

  findByCdnUrl(url: string, preferredKind?: MediaKind): CapturedMediaItem | null {
    const key = extractMediaKeyFromCdnUrl(url);
    if (!key) return null;
    const hit = this.byCdnKey.get(key);
    if (!hit) return null;
    if (preferredKind && hit.kind !== preferredKind) {
      // Poster eşleşmesi varsa video döndür
      if (preferredKind === 'video' && hit.kind === 'video') return hit;
      return null;
    }
    return hit;
  }

  findByCode(code: string, preferredKind?: MediaKind, carouselIndex?: number): CapturedMediaItem | null {
    const list = this.byCode.get(code);
    if (!list || list.length === 0) return null;

    if (carouselIndex !== undefined) {
      const exact = list.find((item) => item.carouselIndex === carouselIndex);
      if (exact) return exact;
    }

    if (preferredKind) {
      const kindMatch = list.find((item) => item.kind === preferredKind);
      if (kindMatch) return kindMatch;
    }

    return list[0] ?? null;
  }

  getAllByCode(code: string): CapturedMediaItem[] {
    const list = this.byCode.get(code);
    if (!list || list.length === 0) return [];
    return [...list].sort((a, b) => (a.carouselIndex ?? 0) - (b.carouselIndex ?? 0));
  }

  getCarouselByCdnUrl(url: string): CapturedMediaItem[] {
    const hit = this.findByCdnUrl(url);
    if (!hit) return [];
    const codeKey = hit.parentCode ?? hit.code;
    if (codeKey) {
      const group = this.getAllByCode(codeKey);
      if (group.length >= 2) return group;
    }
    if (hit.parentId) {
      const siblings: CapturedMediaItem[] = [];
      for (const item of this.byId.values()) {
        if (item.parentId === hit.parentId) siblings.push(item);
      }
      if (siblings.length >= 2) {
        return siblings.sort((a, b) => (a.carouselIndex ?? 0) - (b.carouselIndex ?? 0));
      }
    }
    return [];
  }

  findLatestByUsername(username: string, kind: MediaKind): CapturedMediaItem | null {
    const lower = username.toLowerCase();
    for (let i = this.order.length - 1; i >= 0; i--) {
      const id = this.order[i];
      if (!id) continue;
      const item = this.byId.get(id);
      if (!item) continue;
      if (item.kind === kind && item.username?.toLowerCase() === lower) {
        return item;
      }
    }
    return null;
  }

  findLatest(kind: MediaKind): CapturedMediaItem | null {
    for (let i = this.order.length - 1; i >= 0; i--) {
      const id = this.order[i];
      if (!id) continue;
      const item = this.byId.get(id);
      if (item && item.kind === kind) {
        return item;
      }
    }
    return null;
  }

  private evictIfNeeded(): void {
    while (this.order.length > MAX_ITEMS) {
      const oldestId = this.order.shift();
      if (!oldestId) continue;
      const removed = this.byId.get(oldestId);
      if (!removed) continue;
      this.byId.delete(oldestId);

      const urlKey = extractMediaKeyFromCdnUrl(removed.url);
      if (urlKey && this.byCdnKey.get(urlKey)?.id === oldestId) {
        this.byCdnKey.delete(urlKey);
      }
      if (removed.posterUrl) {
        const posterKey = extractMediaKeyFromCdnUrl(removed.posterUrl);
        if (posterKey && this.byCdnKey.get(posterKey)?.id === oldestId) {
          this.byCdnKey.delete(posterKey);
        }
      }
    }
  }
}
