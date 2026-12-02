import { videoSite } from './config';

export type VideoTemplate = {
  slug: string;
  name: string;
  description: string;
  category: string;
  prompt: string;
  exampleVideoUrl: string;
  poster: string;
  durationSeconds: number;
  credits: number;
  aspectRatio: typeof videoSite.defaultAspectRatio;
  tags: string[];
  useCases: string[];
};

const base = [
  {
    slug: 'product-ad',
    name: 'Product Ad',
    description: 'A clean 16:9 product hero video for launches and landing pages.',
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
    description: 'A presenter-style talking video for explainers and social posts.',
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
  credits: videoSite.creditsPerVideo,
  aspectRatio: videoSite.defaultAspectRatio,
}));

export function getVideoTemplate(slug: string) {
  return videoTemplates.find((t) => t.slug === slug);
}
