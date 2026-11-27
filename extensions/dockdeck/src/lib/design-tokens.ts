/**
 * DockDeck semantik tasarım belirteçleri (Single Source of Truth).
 * Tüm Shadow DOM bileşenleri (:host) bu token katmanını kullanır.
 * Hover/etkileşimlerde konum veya ölçek oynatması yapılmaz; yalnızca renk, kenarlık ve opaklık değişir.
 */
export const DESIGN_TOKENS_CSS = `
:host {
  /* Yüzeyler */
  --ilb-surface-base: #101014;
  --ilb-surface-elevated: #17171d;
  --ilb-surface-card: #1c1c24;
  --ilb-surface-glass: rgba(16, 16, 22, 0.84);
  --ilb-surface-glass-hover: rgba(26, 26, 35, 0.94);
  --ilb-surface-scrim: rgba(6, 6, 10, 0.82);
  --ilb-surface-interactive: rgba(255, 255, 255, 0.08);
  --ilb-surface-interactive-hover: rgba(255, 255, 255, 0.16);

  /* Kenarlıklar */
  --ilb-border-subtle: rgba(255, 255, 255, 0.08);
  --ilb-border-default: rgba(255, 255, 255, 0.14);
  --ilb-border-strong: rgba(255, 255, 255, 0.28);

  /* Metinler */
  --ilb-text-primary: #f4f4f6;
  --ilb-text-secondary: #c4c4cc;
  --ilb-text-muted: #8e8e9a;
  --ilb-text-on-accent: #ffffff;

  /* Semantik vurgu ve durumlar */
  --ilb-accent: #f43f5e;
  --ilb-accent-hover: #e11d48;
  --ilb-accent-soft: rgba(244, 63, 94, 0.18);
  --ilb-status-success: #4ade80;
  --ilb-status-success-border: rgba(74, 222, 128, 0.45);
  --ilb-status-danger: #f87171;
  --ilb-status-danger-border: rgba(248, 113, 113, 0.50);
  --ilb-video-badge-bg: rgba(244, 63, 94, 0.92);
  --ilb-video-border: rgba(244, 63, 94, 0.34);
  --ilb-video-border-hover: rgba(244, 63, 94, 0.78);

  /* Köşe yuvarlatma */
  --ilb-radius-sm: 6px;
  --ilb-radius-md: 9px;
  --ilb-radius-lg: 12px;
  --ilb-radius-xl: 16px;
  --ilb-radius-pill: 999px;

  /* Boyutlar ve boşluklar */
  --ilb-control-xs: 24px;
  --ilb-control-sm: 28px;
  --ilb-control-md: 32px;
  --ilb-gap-xs: 4px;
  --ilb-gap-sm: 6px;
  --ilb-gap-md: 10px;
  --ilb-gap-lg: 16px;

  /* Tipografi */
  --ilb-font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
  --ilb-font-xs: 10.5px;
  --ilb-font-sm: 12px;
  --ilb-font-md: 14px;

  /* Yükselti ve bulanıklık */
  --ilb-shadow-sm: 0 4px 14px rgba(0, 0, 0, 0.40);
  --ilb-shadow-md: 0 12px 28px rgba(0, 0, 0, 0.48);
  --ilb-shadow-lg: 0 28px 70px rgba(0, 0, 0, 0.72);
  --ilb-blur-sm: blur(8px);
  --ilb-blur-md: blur(12px);
  --ilb-blur-lg: blur(16px);

  /* Geçişler (yalnızca renk / kenarlık / opaklık) */
  --ilb-duration-fast: 140ms;
  --ilb-duration-normal: 180ms;
  --ilb-ease: ease;
}

@media (prefers-reduced-motion: reduce) {
  :host {
    --ilb-duration-fast: 0ms;
    --ilb-duration-normal: 0ms;
  }
}
`;
