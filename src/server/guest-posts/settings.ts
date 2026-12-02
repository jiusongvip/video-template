import { videoSite } from '@/content/video/config';

/** Guest post settings from admin config, with defaults. */
export function guestPostSettings(configs: Record<string, string>) {
  const int = (v: string | undefined, fallback: number, max: number) => {
    const n = parseInt(v || '', 10);
    return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : fallback;
  };
  return {
    // Guest posts publish to /blog, so they are unavailable whenever the blog
    // is off in code (videoSite.blogEnabled) — otherwise an admin could take
    // money for an article that has no public URL.
    enabled: videoSite.blogEnabled && configs.guest_post_enabled === 'true',
    minWords: int(configs.guest_post_min_words, 300, 10_000),
  };
}
