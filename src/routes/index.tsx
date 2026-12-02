import { createFileRoute } from '@tanstack/react-router';

import { getLocale } from '@/paraglide/runtime.js';
import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import { SupportWidget } from '@/blocks/support-widget';
import { VideoGenerator } from '@/blocks/video-generator';
import {
  VideoFaq,
  videoFaqItems,
  VideoFeatures,
  VideoFinalCta,
  VideoHero,
  VideoHowItWorks,
  VideoPricingTeaser,
  VideoSpecs,
  VideoTemplateWall,
  VideoUseCases,
} from '@/blocks/video-sections';
import { videoSite } from '@/content/video/config';
import {
  faqJsonLd,
  videoHomeJsonLd,
  videoSeoLinks,
  videoSeoMeta,
} from '@/content/video/seo';

function HomePage() {
  return (
    <div className="bg-background text-foreground flex min-h-screen flex-col">
      <Header />
      <main>
        <VideoHero />
        <VideoGenerator />
        <VideoTemplateWall />
        <VideoSpecs />
        <VideoHowItWorks />
        <VideoFeatures />
        <VideoUseCases />
        <VideoPricingTeaser />
        <VideoFaq />
        <VideoFinalCta />
      </main>
      <Footer />
      <SupportWidget />
    </div>
  );
}

export const Route = createFileRoute('/')({
  loader: () => ({ locale: getLocale() }),
  head: ({ loaderData }) => {
    const locale = loaderData?.locale ?? 'en';
    return {
      meta: videoSeoMeta({
        title: `${videoSite.seo.homeTitle} | ${videoSite.brandName}`,
        description: videoSite.seo.homeDescription,
        path: '/',
        locale,
      }),
      links: videoSeoLinks('/', locale),
      scripts: [
        {
          type: 'application/ld+json',
          children: JSON.stringify(videoHomeJsonLd(locale)),
        },
        {
          type: 'application/ld+json',
          children: JSON.stringify(faqJsonLd(videoFaqItems)),
        },
      ],
    };
  },
  component: HomePage,
});
