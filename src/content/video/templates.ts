import { videoSite } from './config';

export type VideoTemplate = {
  slug: string;
  name: string;
  description: string;
  /**
   * Longer copy shown on the template detail page. Unique per template, so
   * every template URL has real content of its own for search engines.
   */
  longDescription?: string;
  /** Optional meta-description override; defaults to `description`. */
  seoDescription?: string;
  category: string;
  prompt: string;
  exampleVideoUrl: string;
  poster: string;
  durationSeconds: number;
  aspectRatio: typeof videoSite.defaultAspectRatio;
  tags: string[];
  useCases: string[];
};

const base = [
  {
    slug: 'product-ad',
    name: 'Product Ad',
    description:
      'A clean 16:9 product hero video for launches and landing pages.',
    longDescription:
      'The Product Ad template frames a single hero product in a clean studio setup with slow, deliberate camera movement. Use it for launch pages, paid social creative and marketplace listings where the product has to read clearly in the first second.',
    category: 'Marketing',
    prompt:
      'Create a polished 16:9 product advertisement: hero product on a clean studio background, slow push-in, soft reflections, headline space at the top, modern commercial lighting, 5 seconds.',
    poster: '/video-placeholder.svg',
    durationSeconds: 5,
    tags: ['ad', 'product', 'ecommerce'],
    useCases: ['Landing page hero', 'Paid ad creative', 'Product launch'],
  },
  {
    slug: 'talking-avatar',
    name: 'Talking Avatar',
    description:
      'A presenter-style talking video for explainers and social posts.',
    longDescription:
      'The Talking Avatar template centres a friendly presenter in a bright, neutral space with room for captions. It suits course intros, feature walkthroughs and social announcements where a human face carries the message and keeps viewers watching.',
    category: 'Creator',
    prompt:
      'Create a 16:9 talking presenter video: friendly presenter centered, clean office background, natural gestures, captions space at the bottom, bright even lighting, 5 seconds.',
    poster: '/video-placeholder.svg',
    durationSeconds: 5,
    tags: ['avatar', 'explainer', 'talking'],
    useCases: ['Explainer', 'Course intro', 'Social post'],
  },
  {
    slug: 'cinematic-travel',
    name: 'Cinematic Travel',
    description: 'Sweeping travel footage with cinematic colour and movement.',
    longDescription:
      'The Cinematic Travel template produces a smooth aerial sweep with a warm film grade and no on-screen text. Pair it with destination pages, hotel promos and travel stories that need atmosphere more than detail.',
    category: 'Travel',
    prompt:
      'Create a cinematic 16:9 travel video: aerial sweep over coastline at golden hour, smooth drone movement, warm film grade, no text, 5 seconds.',
    poster: '/video-placeholder.svg',
    durationSeconds: 5,
    tags: ['travel', 'cinematic', 'drone'],
    useCases: ['Travel blog', 'Hotel promo', 'Reel background'],
  },
  {
    slug: 'pet-moment',
    name: 'Pet Moment',
    description: 'A warm, shareable pet moment made for social feeds.',
    longDescription:
      'The Pet Moment template captures a warm, natural-light scene with gentle camera movement for feeds that reward emotion. It works for social posts, greeting videos and pet-brand campaigns that want a genuine, feel-good tone.',
    category: 'Social',
    prompt:
      'Create a heartwarming 16:9 pet video: happy pet in a sunny living room, gentle camera movement, natural light, joyful mood, 5 seconds.',
    poster: '/video-placeholder.svg',
    durationSeconds: 5,
    tags: ['pet', 'social', 'cute'],
    useCases: ['Social post', 'Pet brand ad', 'Greeting video'],
  },
  {
    slug: 'food-showcase',
    name: 'Food Showcase',
    description: 'Close-up food video with steam, texture and appetite appeal.',
    longDescription:
      'The Food Showcase template keeps the camera close to the plate — rising steam, visible texture and a slow rotation under restaurant lighting. Use it for menus, delivery listings and food ads that need appetite appeal at a glance.',
    category: 'Food',
    prompt:
      'Create a 16:9 food showcase video: close-up of a signature dish, rising steam, slow rotation, restaurant lighting, shallow depth of field, 5 seconds.',
    poster: '/video-placeholder.svg',
    durationSeconds: 5,
    tags: ['food', 'restaurant', 'close-up'],
    useCases: ['Restaurant menu', 'Delivery listing', 'Food ad'],
  },
  {
    slug: 'social-hook',
    name: 'Social Hook',
    description: 'A fast, punchy opening hook for short-form and ads.',
    longDescription:
      'The Social Hook template is built around the first second: bold motion, high contrast and space for a headline overlay. It is the short-form opener for promos, announcements and paid ads that have to stop the scroll immediately.',
    category: 'Social',
    prompt:
      'Create a punchy 16:9 social hook video: bold motion in the first second, high contrast, energetic pacing, space for a headline overlay, 5 seconds.',
    poster: '/video-placeholder.svg',
    durationSeconds: 5,
    tags: ['social', 'hook', 'ads'],
    useCases: ['Ad hook', 'Promo opener', 'Announcement'],
  },
];

export const videoTemplates: VideoTemplate[] = base.map((t) => ({
  ...t,
  exampleVideoUrl: videoSite.mockVideoUrl,
  aspectRatio: videoSite.defaultAspectRatio,
}));

export function getVideoTemplate(slug: string) {
  return videoTemplates.find((t) => t.slug === slug);
}

/** Templates to cross-link from a detail page: same category first. */
export function relatedVideoTemplates(slug: string, limit = 3) {
  const current = getVideoTemplate(slug);
  if (!current) return [];
  return [...videoTemplates]
    .filter((t) => t.slug !== slug)
    .sort((a, b) => {
      const aSame = a.category === current.category ? 0 : 1;
      const bSame = b.category === current.category ? 0 : 1;
      return aSame - bSame;
    })
    .slice(0, limit);
}
