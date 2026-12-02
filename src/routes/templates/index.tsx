import { createFileRoute } from '@tanstack/react-router';

import { Link } from '@/core/i18n/navigation';
import { getLocale } from '@/paraglide/runtime.js';
import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import { VideoFaq, videoFaqItems } from '@/blocks/video-sections';
import { videoSite } from '@/content/video/config';
import {
  faqJsonLd,
  videoCreateHref,
  videoSeoLinks,
  videoSeoMeta,
  videoTemplatesJsonLd,
} from '@/content/video/seo';
import { videoTemplates } from '@/content/video/templates';

function TemplatesPage() {
  return (
    <div className="bg-background text-foreground flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <section className="px-4 py-20">
          <div className="mx-auto max-w-6xl">
            <h1 className="font-serif text-5xl tracking-tight">
              AI video templates
            </h1>
            <p className="text-muted-foreground mt-4 max-w-2xl">
              Reusable 16:9 templates for ads, social clips, explainers and
              lifestyle footage. Every template pre-fills its prompt, duration
              and framing — choose one, optionally add a reference image, and
              generate.
            </p>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {videoTemplates.map((t) => (
                <article
                  key={t.slug}
                  className="overflow-hidden rounded-2xl border"
                >
                  <div className="relative aspect-video w-full bg-black">
                    <video
                      src={t.exampleVideoUrl}
                      poster={t.poster}
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      className="size-full object-cover"
                    />
                    <span className="absolute bottom-2 left-2 rounded bg-black/70 px-2 py-1 text-xs text-white">
                      16:9 · Mock
                    </span>
                  </div>
                  <div className="p-5">
                    <p className="text-xs tracking-wide uppercase opacity-60">
                      {t.category}
                    </p>
                    <h2 className="mt-1 font-medium">{t.name}</h2>
                    <p className="text-muted-foreground mt-2 text-sm">
                      {t.description}
                    </p>
                    <div className="mt-4 flex gap-4 text-sm">
                      <Link href={`/templates/${t.slug}`} className="underline">
                        Details
                      </Link>
                      <a href={videoCreateHref(t.slug)} className="underline">
                        Generate
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t px-4 py-16">
          <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-2">
            <div>
              <h2 className="font-serif text-3xl tracking-tight">
                How to choose a video template
              </h2>
              <p className="text-muted-foreground mt-3 text-sm leading-6">
                Start from the job the video has to do. The style, camera
                movement and pacing are already set — you only decide the
                subject.
              </p>
              <ul className="mt-5 list-disc space-y-2 pl-5 text-sm leading-6">
                <li>
                  <strong>Launching or selling a product:</strong> Product Ad or
                  Social Hook for a clear, high-contrast hero.
                </li>
                <li>
                  <strong>Explaining something:</strong> Talking Avatar for
                  presenter-led intros and walkthroughs.
                </li>
                <li>
                  <strong>Building atmosphere:</strong> Cinematic Travel, Food
                  Showcase or Pet Moment for lifestyle footage.
                </li>
              </ul>
              <Link
                href="/pricing"
                className="mt-6 inline-block text-sm font-medium underline underline-offset-4"
              >
                See video pricing
              </Link>
            </div>
            <div>
              <h2 className="font-serif text-3xl tracking-tight">
                What every template includes
              </h2>
              <ul className="mt-5 list-disc space-y-2 pl-5 text-sm leading-6">
                <li>A ready-written prompt tuned for the format</li>
                <li>16:9 framing by default, with 9:16 on demand</li>
                <li>
                  An optional reference image step for product or character
                  shots
                </li>
                <li>The same per-video price, whatever the template</li>
                <li>
                  A public detail page with examples, use cases and the exact
                  prompt
                </li>
              </ul>
            </div>
          </div>
        </section>

        <VideoFaq />
      </main>
      <Footer />
    </div>
  );
}

export const Route = createFileRoute('/templates/')({
  loader: () => ({ locale: getLocale() }),
  head: ({ loaderData }) => {
    const locale = loaderData?.locale ?? 'en';
    return {
      meta: videoSeoMeta({
        title: `${videoSite.seo.templatesTitle} | ${videoSite.brandName}`,
        description: videoSite.seo.templatesDescription,
        path: '/templates',
        locale,
      }),
      links: videoSeoLinks('/templates', locale),
      scripts: [
        {
          type: 'application/ld+json',
          children: JSON.stringify(videoTemplatesJsonLd(locale)),
        },
        {
          type: 'application/ld+json',
          children: JSON.stringify(faqJsonLd(videoFaqItems)),
        },
      ],
    };
  },
  component: TemplatesPage,
});
