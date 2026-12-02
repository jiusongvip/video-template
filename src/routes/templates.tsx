import { createFileRoute } from '@tanstack/react-router';

import { Link } from '@/core/i18n/navigation';
import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import { VideoFaq } from '@/blocks/video-sections';
import { videoTemplates } from '@/content/video/templates';
import { videoSite } from '@/content/video/config';

function TemplatesPage() {
  return (
    <div className="bg-background text-foreground flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <section className="px-4 py-20">
          <div className="mx-auto max-w-6xl">
            <h1 className="font-serif text-5xl tracking-tight">Video templates</h1>
            <p className="text-muted-foreground mt-4 max-w-xl">
              Reusable 16:9 templates. Pick one to start — every template is defined in{' '}
              <code>src/content/video/templates.ts</code>.
            </p>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {videoTemplates.map((t) => (
                <article key={t.slug} className="overflow-hidden rounded-2xl border">
                  <div className="relative aspect-video w-full bg-black">
                    <video src={t.exampleVideoUrl} poster={t.poster} muted loop playsInline preload="metadata" className="size-full object-cover" />
                    <span className="absolute bottom-2 left-2 rounded bg-black/70 px-2 py-1 text-xs text-white">16:9 · Mock</span>
                  </div>
                  <div className="p-5">
                    <p className="text-xs uppercase tracking-wide opacity-60">{t.category}</p>
                    <h2 className="mt-1 font-medium">{t.name}</h2>
                    <p className="text-muted-foreground mt-2 text-sm">{t.description}</p>
                    <div className="mt-4 flex gap-4 text-sm">
                      <Link href={`/templates/${t.slug}`} className="underline">Details</Link>
                      <a href={`/?template=${t.slug}#create`} className="underline">Generate</a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
        <VideoFaq />
      </main>
      <Footer />
    </div>
  );
}

export const Route = createFileRoute('/templates')({
  head: () => ({
    meta: [
      { title: `Video Templates — ${videoSite.brandName}` },
      { name: 'description', content: 'Browse reusable 16:9 AI video templates.' },
    ],
  }),
  component: TemplatesPage,
});
