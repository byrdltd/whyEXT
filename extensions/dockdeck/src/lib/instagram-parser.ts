import type { CapturedMediaItem, MediaSourceType } from './types';

interface Candidate {
  url?: unknown;
  width?: unknown;
  height?: unknown;
  type?: unknown;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function isDirectHttpUrl(url: string | undefined): url is string {
  if (!url) return false;
  return url.startsWith('https://') || url.startsWith('http://');
}

function pickBestCandidate(list: unknown): { url: string; width?: number; height?: number } | null {
  if (!Array.isArray(list)) return null;
  let best: { url: string; width?: number; height?: number; score: number } | null = null;

  for (const raw of list) {
    const item = asRecord(raw) as Candidate | null;
    if (!item) continue;
    const url = asString(item.url);
    if (!isDirectHttpUrl(url)) continue;
    const width = asNumber(item.width) ?? 0;
    const height = asNumber(item.height) ?? 0;
    const score = width * height;

    if (!best || score > best.score) {
      best = {
        url,
        width: width > 0 ? width : undefined,
        height: height > 0 ? height : undefined,
        score,
      };
    }
  }

  return best ? { url: best.url, width: best.width, height: best.height } : null;
}

function pickBestDisplayResource(list: unknown): { url: string; width?: number; height?: number } | null {
  if (!Array.isArray(list)) return null;
  let best: { url: string; width?: number; height?: number; score: number } | null = null;

  for (const raw of list) {
    const item = asRecord(raw);
    if (!item) continue;
    const url = asString(item.src);
    if (!isDirectHttpUrl(url)) continue;
    const width = asNumber(item.config_width) ?? 0;
    const height = asNumber(item.config_height) ?? 0;
    const score = width * height;

    if (!best || score > best.score) {
      best = {
        url,
        width: width > 0 ? width : undefined,
        height: height > 0 ? height : undefined,
        score,
      };
    }
  }

  return best ? { url: best.url, width: best.width, height: best.height } : null;
}

function extractUsername(node: Record<string, unknown>, fallback?: string): string | undefined {
  const user = asRecord(node.user) ?? asRecord(node.owner);
  if (user) {
    const name = asString(user.username);
    if (name) return name;
  }
  return fallback;
}

function detectSourceType(node: Record<string, unknown>, fallback: MediaSourceType): MediaSourceType {
  const productType = asString(node.product_type);
  if (productType === 'clips') return 'reel';
  if (productType === 'story') return 'story';
  if (productType === 'feed' || productType === 'carousel_container') return 'feed';
  if (asNumber(node.expiring_at) !== undefined) return 'story';
  return fallback;
}

function extractSingleNode(
  node: Record<string, unknown>,
  context: {
    username?: string;
    parentId?: string;
    parentCode?: string;
    carouselIndex?: number;
    sourceType: MediaSourceType;
  },
  out: CapturedMediaItem[],
  seenKeys: Set<string>,
): boolean {
  const id =
    asString(node.pk) ??
    asString(node.id) ??
    (asNumber(node.pk) !== undefined ? String(node.pk) : undefined);
  const code = asString(node.code) ?? asString(node.shortcode) ?? context.parentCode;
  const username = extractUsername(node, context.username);
  const takenAt = asNumber(node.taken_at) ?? asNumber(node.taken_at_timestamp);
  const sourceType = detectSourceType(node, context.sourceType);

  let foundAny = false;

  // Karusel slaytları (v1 / yeni GraphQL formatı)
  if (Array.isArray(node.carousel_media) && node.carousel_media.length > 0) {
    node.carousel_media.forEach((childRaw, index) => {
      const child = asRecord(childRaw);
      if (!child) return;
      const ok = extractSingleNode(
        child,
        {
          username,
          parentId: id ?? context.parentId,
          parentCode: code,
          carouselIndex: index,
          sourceType,
        },
        out,
        seenKeys,
      );
      if (ok) foundAny = true;
    });
    return foundAny;
  }

  // Karusel slaytları (eski GraphQL sidecar formatı)
  const sidecar = asRecord(node.edge_sidecar_to_children);
  if (sidecar && Array.isArray(sidecar.edges) && sidecar.edges.length > 0) {
    sidecar.edges.forEach((edgeRaw, index) => {
      const edge = asRecord(edgeRaw);
      const child = edge ? asRecord(edge.node) : null;
      if (!child) return;
      const ok = extractSingleNode(
        child,
        {
          username,
          parentId: id ?? context.parentId,
          parentCode: code,
          carouselIndex: index,
          sourceType,
        },
        out,
        seenKeys,
      );
      if (ok) foundAny = true;
    });
    return foundAny;
  }

  // Video URL adayları
  const bestVideo = pickBestCandidate(node.video_versions);
  const directVideoUrl = asString(node.video_url);
  const imageVersions2 = asRecord(node.image_versions2);
  const bestImage =
    pickBestCandidate(imageVersions2?.candidates) ??
    pickBestDisplayResource(node.display_resources) ??
    (isDirectHttpUrl(asString(node.display_url))
      ? { url: asString(node.display_url)! }
      : null);

  if (bestVideo || isDirectHttpUrl(directVideoUrl)) {
    const url = bestVideo?.url ?? directVideoUrl!;
    const itemId = id ?? `${code ?? 'vid'}_${context.carouselIndex ?? 0}`;
    const key = `v:${itemId}:${url.slice(0, 120)}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      out.push({
        id: itemId,
        code,
        username,
        kind: 'video',
        url,
        posterUrl: bestImage?.url,
        width: bestVideo?.width ?? asNumber(node.original_width),
        height: bestVideo?.height ?? asNumber(node.original_height),
        takenAt,
        carouselIndex: context.carouselIndex,
        parentId: context.parentId,
        parentCode: context.parentCode,
        sourceType,
        capturedAt: Date.now(),
      });
    }
    return true;
  }

  // Fotoğraf URL adayları (yalnızca gerçek medya düğümlerinde; profil fotoğrafı vb. hariç)
  const looksLikeMediaNode =
    id !== undefined &&
    (node.media_type !== undefined ||
      node.image_versions2 !== undefined ||
      node.display_resources !== undefined ||
      node.display_url !== undefined);

  if (looksLikeMediaNode && bestImage) {
    const itemId = id!;
    const key = `i:${itemId}:${bestImage.url.slice(0, 120)}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      out.push({
        id: itemId,
        code,
        username,
        kind: 'image',
        url: bestImage.url,
        width: bestImage.width ?? asNumber(node.original_width),
        height: bestImage.height ?? asNumber(node.original_height),
        takenAt,
        carouselIndex: context.carouselIndex,
        parentId: context.parentId,
        parentCode: context.parentCode,
        sourceType,
        capturedAt: Date.now(),
      });
    }
    return true;
  }

  return foundAny;
}

export function extractMediaFromPayload(
  payload: unknown,
  defaultSourceType: MediaSourceType = 'unknown',
): CapturedMediaItem[] {
  const results: CapturedMediaItem[] = [];
  const seenKeys = new Set<string>();
  const visited = new WeakSet<object>();

  function walk(
    current: unknown,
    depth: number,
    inheritedUsername: string | undefined,
    inheritedSource: MediaSourceType,
  ): void {
    if (depth > 28 || current === null || typeof current !== 'object') return;
    if (visited.has(current)) return;
    visited.add(current);

    if (Array.isArray(current)) {
      for (const item of current) {
        walk(item, depth + 1, inheritedUsername, inheritedSource);
      }
      return;
    }

    const record = current as Record<string, unknown>;
    const nextUsername = extractUsername(record, inheritedUsername);
    const nextSource = detectSourceType(record, inheritedSource);

    // Önce bu düğümün kendisi bir medya kaydı mı dene
    const isMediaCandidate =
      record.video_versions !== undefined ||
      record.video_url !== undefined ||
      record.carousel_media !== undefined ||
      record.edge_sidecar_to_children !== undefined ||
      (record.image_versions2 !== undefined && (record.pk !== undefined || record.id !== undefined)) ||
      (record.display_url !== undefined && (record.shortcode !== undefined || record.id !== undefined));

    if (isMediaCandidate) {
      extractSingleNode(
        record,
        {
          username: nextUsername,
          sourceType: nextSource,
        },
        results,
        seenKeys,
      );
    }

    for (const [key, value] of Object.entries(record)) {
      if (value === null || typeof value !== 'object') continue;
      // Medya çıkarmayı zaten işlediğimiz alt dizileri tekrar dolaşma
      if (
        key === 'video_versions' ||
        key === 'image_versions2' ||
        key === 'display_resources' ||
        key === 'carousel_media' ||
        key === 'edge_sidecar_to_children'
      ) {
        continue;
      }
      const childSource: MediaSourceType =
        key.includes('reel') || key.includes('story') || key === 'reels_media'
          ? key.includes('clip')
            ? 'reel'
            : 'story'
          : key.includes('clip')
            ? 'reel'
            : nextSource;
      walk(value, depth + 1, nextUsername, childSource);
    }
  }

  walk(payload, 0, undefined, defaultSourceType);
  return results;
}

export function extractMediaKeyFromCdnUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    const segments = parsed.pathname.split('/').filter(Boolean);
    const last = segments[segments.length - 1];
    if (!last) return null;
    // Instagram CDN dosya adları genelde benzersiz bir kimlik içerir (örn. 45678_12345_n.jpg / .mp4)
    return last.split('?')[0] ?? null;
  } catch {
    return null;
  }
}
