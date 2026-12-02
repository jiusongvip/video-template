import { createFileRoute, notFound } from '@tanstack/react-router';

import { m } from '@/paraglide/messages.js';
import { getLocale } from '@/paraglide/runtime.js';
import { Footer } from '@/blocks/footer';
import { GuestPostLanding } from '@/blocks/guest-post';
import { Header } from '@/blocks/header';
import { videoSite } from '@/content/video/config';

export const Route = createFileRoute('/guest-post')({
  loader: () => {
    // Guest posts publish to /blog, which is off by default — see
    // videoSite.blogEnabled.
    if (!videoSite.blogEnabled) throw notFound();
    const locale = getLocale();
    return {
      title: m['guest_posts.landing.title']({}, { locale }),
      description: m['guest_posts.landing.description']({}, { locale }),
    };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: loaderData.title },
          { name: 'description', content: loaderData.description },
        ]
      : [],
  }),
  component: GuestPostPage,
});

function GuestPostPage() {
  return (
    <div className="bg-background text-foreground flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <GuestPostLanding />
      </main>
      <Footer />
    </div>
  );
}
