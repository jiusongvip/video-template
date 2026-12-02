import { envConfigs } from '@/config';

export type VideoAspectRatio = '16:9' | '9:16' | '1:1' | '4:3';

export const videoSite = {
  brandName: 'VideoStudio AI',
  domain: envConfigs.app_url,
  subjectNoun: 'video',
  heroTitle: 'Turn one idea into a ready-to-share video.',
  heroSubtitle:
    'Pick a template, describe your scene, and get a 16:9 video in minutes. Mock preview — swap in a real provider later without changing pages.',
  // Pricing / credits — change here + src/config/pricing.ts when launching a vertical
  priceUsd: 4.99,
  creditsPerVideo: 20,
  packCredits: 100,
  packPriceUsd: 4.99,
  // Provider — 'mock' ships by default. Set to 'kie' | 'fal' | 'replicate' when wiring a real provider in src/routes/api/video/generate.ts
  modelProvider: 'mock',
  modelName: 'mock/video-v1',
  // Default video spec — user requirement: 16:9 by default
  defaultAspectRatio: '16:9' as VideoAspectRatio,
  supportedAspectRatios: ['16:9', '9:16', '1:1'] as VideoAspectRatio[],
  defaultDurationSeconds: 5,
  defaultFps: 24,
  uploadMaxMb: 10,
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
