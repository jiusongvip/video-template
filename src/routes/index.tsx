import { createFileRoute } from '@tanstack/react-router';

import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import { SupportWidget } from '@/blocks/support-widget';
import { VideoGenerator } from '@/blocks/video-generator';
import { VideoFaq, VideoHero, VideoHowItWorks, VideoTemplateWall, videoFaqItems } from '@/blocks/video-sections';
import { videoSite } from '@/content/video/config';

function HomePage() {
  return (
    <div className="bg-background text-foreground flex min-h-screen flex-col">
      <Header />
      <main>
        <VideoHero />
        <VideoGenerator />
        <VideoTemplateWall />
        <VideoHowItWorks />
        <VideoFaq />
      </main>
      <Footer />
      <SupportWidget />
    </div>
  );
}

export const Route = createFileRoute('/')({
  head: () => ({
    meta: [
      { title: `${videoSite.brandName} — ${videoSite.heroTitle}` },
      { name: 'description', content: videoSite.heroSubtitle },
    ],
    links: [{ rel: 'canonical', href: videoSite.domain }],
    scripts: [
      {
        type: 'application/ld+json',
        children: JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: videoSite.brandName,
          offers: { '@type': 'Offer', price: videoSite.priceUsd, priceCurrency: 'USD', availability: 'https://schema.org/InStock' },
        }),
      },
      {
        type: 'application/ld+json',
        children: JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: videoFaqItems.map(([name, text]) => ({
            '@type': 'Question',
            name,
            acceptedAnswer: { '@type': 'Answer', text },
          })),
        }),
      },
    ],
  }),
  component: HomePage,
});
