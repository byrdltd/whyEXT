export type MediaKind = 'video' | 'image';

export type MediaSourceType = 'feed' | 'reel' | 'post' | 'story' | 'unknown';

export interface CapturedMediaItem {
  id: string;
  code?: string;
  username?: string;
  kind: MediaKind;
  url: string;
  posterUrl?: string;
  width?: number;
  height?: number;
  takenAt?: number;
  carouselIndex?: number;
  parentId?: string;
  parentCode?: string;
  sourceType: MediaSourceType;
  capturedAt: number;
}

export interface ResolvedMedia {
  url: string;
  kind: MediaKind;
  filename: string;
  id?: string;
  code?: string;
  username?: string;
}

export interface ExtensionSettings {
  enabled: boolean;
  showVideoBar: boolean;
  showImageButtons: boolean;
  rememberVolume: boolean;
  keyboardShortcuts: boolean;
  savedVolume: number;
  savedMuted: boolean;
  savedPlaybackRate: number;
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  enabled: true,
  showVideoBar: true,
  showImageButtons: true,
  rememberVolume: true,
  keyboardShortcuts: true,
  savedVolume: 0.8,
  savedMuted: false,
  savedPlaybackRate: 1,
};

export const BRIDGE_CHANNEL = '__dockdeck_bridge_v1__';

export type BridgeMessage =
  | {
      channel: typeof BRIDGE_CHANNEL;
      type: 'BRIDGE_READY';
    }
  | {
      channel: typeof BRIDGE_CHANNEL;
      type: 'MEDIA_CAPTURED';
      items: CapturedMediaItem[];
    }
  | {
      channel: typeof BRIDGE_CHANNEL;
      type: 'PROBE_ELEMENT_REQUEST';
      requestId: string;
      probeId: string;
    }
  | {
      channel: typeof BRIDGE_CHANNEL;
      type: 'PROBE_ELEMENT_RESPONSE';
      requestId: string;
      item: CapturedMediaItem | null;
      carouselItems?: CapturedMediaItem[];
    };

export type RuntimeRequest =
  | {
      type: 'DOWNLOAD_MEDIA';
      url: string;
      filename: string;
    }
  | {
      type: 'DOWNLOAD_ZIP';
      archiveName: string;
      items: Array<{ url: string; filename: string }>;
    }
  | {
      type: 'OPEN_IN_NEW_TAB';
      url: string;
    };

export interface RuntimeResponse {
  ok: boolean;
  error?: string;
}
