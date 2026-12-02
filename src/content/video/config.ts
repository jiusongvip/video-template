import { envConfigs } from '@/config';
import { VIDEO_PRICE_USD } from '@/config/pricing';

export type VideoAspectRatio = '16:9' | '9:16' | '1:1' | '4:3';

/**
 * Everything a new video vertical changes lives in this file (plus
 * `src/content/video/templates.ts`): brand, copy, SEO, pricing knobs, aspect
 * ratios and feature switches. Pages, the generator, the API and the SEO
 * helpers all read from here, so a new vertical never touches a route.
 */
export const videoSite = {
  /**
   * Brand shown in the site header/footer and every SEO title. Keep it
   * separate from VITE_APP_NAME so this marketing site can carry its own
   * brand while the app name stays generic.
   */
  brandName: 'VideoStudio AI',
  domain: envConfigs.app_url,
  subjectNoun: 'video',
  tagline: 'Create polished 16:9 videos from reusable templates.',
  heroTitle: 'Turn one idea into a ready-to-share video.',
  heroSubtitle:
    'Pick a template, add a reference image if you like, and get a 16:9 video in minutes. Mock preview — swap in a real provider later without changing pages.',

  // ─── SEO — every page title/description is built from these ─────────────
  /**
   * Locales whose page copy is actually translated. The video copy ships in
   * English only, so /zh video pages canonicalize to the English page and do
   * not claim a zh hreflang until the copy is localized. When you translate
   * the copy, add 'zh' here and the canonical/hreflang/sitemap signals follow.
   */
  indexableLocales: ['en'] as const,
  seo: {
    homeTitle: 'AI Video Generator — 16:9 Videos from Reusable Templates',
    homeDescription: `Create 16:9 AI videos from reusable templates for $${VIDEO_PRICE_USD} per video. Pick a style, add an optional reference image, and generate in minutes.`,
    templatesTitle: 'AI Video Templates — Product, Social, Travel & More',
    templatesDescription:
      'Browse reusable AI video templates for product ads, talking avatars, cinematic travel, pets, food and social hooks. Every template is pre-configured for 16:9 output.',
    pricingTitle: `Pricing — $${VIDEO_PRICE_USD} per AI Video`,
    pricingDescription:
      'Buy one video at a time. Choose any template, generate in 16:9 or 9:16, and download it — no subscription.',
    /** 1200×630 social preview used by og:image / twitter:image. */
    ogImage: '/og-video-template.png',
    ogImageAlt: 'Template-based AI video generation — VideoStudio AI',
  },

  // ─── Pricing — one-time purchase per video ──────────────────────────────
  /** Price per video in USD. One purchase = one video. */
  priceUsd: VIDEO_PRICE_USD,
  /**
   * Internal generation units charged for one video. The user buys videos,
   * never credits; this stays 1 so every purchase unlocks one generation.
   */
  unitsPerVideo: 1,
  // Provider — 'mock' ships by default. Set to 'kie' | 'fal' | 'replicate' when wiring a real provider in src/routes/api/video/generate.ts
  modelProvider: 'mock',
  modelName: 'mock/video-v1',
  // Default video spec — user requirement: 16:9 by default
  defaultAspectRatio: '16:9' as VideoAspectRatio,
  supportedAspectRatios: ['16:9', '9:16'] as VideoAspectRatio[],
  defaultDurationSeconds: 5,
  defaultFps: 24,

  /**
   * How many reference images one generation may use. The generator UI, the
   * batch uploader and the generate API all read this number — raise it to 2
   * (or more) for templates that need several angles, no other change
   * required.
   */
  referenceImageLimit: 1,
  uploadMaxMb: 10,

  /**
   * Blog / articles are off by default: the public nav hides Blog and /blog*
   * returns 404. Turn this on when the site publishes articles — guest posts
   * (Admin → Settings → Users) also need it on.
   */
  blogEnabled: false,

  // Public sample MP4s used only as Mock playback (Google's public sample bucket)
  mockVideoUrl:
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
  mockPosterGradient: 'from-violet-500 via-fuchsia-500 to-amber-400',
} as const;

export function aspectRatioClass(ratio: string) {
  switch (ratio) {
    case '9:16':
      return 'aspect-[9/16]';
    case '1:1':
      return 'aspect-square';
    case '4:3':
      return 'aspect-[4/3]';
    case '16:9':
    default:
      return 'aspect-video';
  }
}
