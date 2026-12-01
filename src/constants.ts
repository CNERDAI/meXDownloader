/** Injected from package.json in vite.config.ts — bump version only in package.json. */
export const APP_VERSION = __APP_VERSION__;

/**
 * Version from the `build-version` meta tag in index.html (injected at build/dev by Vite).
 * Prefer this for first paint so a cached JS file cannot show an old number while HTML is fresh.
 */
export function readVersionFromIndexHtml(): string {
  if (typeof document === 'undefined') return APP_VERSION;
  const el = document.querySelector('meta[name="build-version"]');
  const v = el?.getAttribute('content')?.trim();
  return v && v.length > 0 ? v : APP_VERSION;
}

/** Same-origin in both dev (Vite proxy) and production (Express serves everything). */
export const PROXY_BASE = '';

/**
 * Referral link shown in Settings and the README for people who need a proxy
 * account to self-host. This is an affiliate link: the project owner may earn
 * a commission when someone signs up through it.
 */
export const PROXY_SIGNUP_URL = 'https://www.webshare.io/?referral_code=1k4676t93mma';

/** Public source code for this app. Shown in the footer. */
export const GITHUB_URL = 'https://github.com/CNERDAI/meXDownloader';

export const FORMAT_LABELS: Record<string, string> = {
  mp3: 'MP3 (Audio)',
  m4a: 'M4A (Audio)',
  mp4: 'MP4 (Video)',
  webm: 'WebM (Video)',
  details: 'Details only',
};

export const QUALITY_LABELS: Record<string, string> = {
  best: 'Best Available',
  high: 'High (720p / 192kbps)',
  medium: 'Medium (480p / 128kbps)',
  low: 'Low (360p / 64kbps)',
};

export const MAX_CONCURRENT_DOWNLOADS = 3;

export const EXAMPLE_X_URL = 'https://x.com/Rainmaker1973/status/2127356976665620787/video/1';
