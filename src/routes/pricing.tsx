import { createFileRoute } from '@tanstack/react-router';

import { getLocale } from '@/paraglide/runtime.js';
import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import { Pricing } from '@/blocks/pricing';
import { videoSite } from '@/content/video/config';
import { videoSeoLinks, videoSeoMeta } from '@/content/video/seo';

export const Route = createFileRoute('/pricing')({
  loader: () => ({ locale: getLocale() }),
  head: ({ loaderData }) => {
    const locale = loaderData?.locale ?? 'en';
    return {
      meta: videoSeoMeta({
        title: `${videoSite.seo.pricingTitle} | ${videoSite.brandName}`,
        description: videoSite.seo.pricingDescription,
        path: '/pricing',
        locale,
      }),
      links: videoSeoLinks('/pricing', locale),
    };
  },
  component: PricingPage,
});

function PricingPage() {
  return (
    <div className="bg-background text-foreground flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <Pricing />
      </main>
      <Footer />
    </div>
  );
}
