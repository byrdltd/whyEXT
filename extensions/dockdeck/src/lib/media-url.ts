/** Instagram serves post media only from these CDN domains (manifest host_permissions match them). */
const MEDIA_HOST_SUFFIXES = ['.cdninstagram.com', '.fbcdn.net'] as const;

/**
 * The background script downloads or opens only Instagram CDN media over https.
 * Messages reach it from the page bridge, so any other address is refused.
 */
export function isInstagramMediaUrl(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  const host = parsed.hostname.toLowerCase();
  return MEDIA_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
}
