import { createFileRoute, notFound } from '@tanstack/react-router';

import { Link } from '@/core/i18n/navigation';
import { getLocale } from '@/paraglide/runtime.js';
import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import { videoSite } from '@/content/video/config';
import {
  breadcrumbJsonLd,
  videoCreateHref,
  videoSeoLinks,
  videoSeoMeta,
} from '@/content/video/seo';
import {
  getVideoTemplate,
  relatedVideoTemplates,
} from '@/content/video/templates';

function TemplateDetailPage() {
  const { slug } = Route.useParams();
  const t = getVideoTemplate(slug);
  if (!t) throw notFound();
  const related = relatedVideoTemplates(t.slug);

  return (
    <div className="bg-background text-foreground flex min-h-screen flex-col">
      <Header />
      <main className="flex-1 px-4 py-16">
        <div className="mx-auto max-w-4xl">
          <Link href="/templates" className="text-sm underline">
            ← All templates
          </Link>
          <p className="mt-6 text-xs tracking-wide uppercase opacity-60">
            {t.category}
          </p>
          <h1 className="mt-2 font-serif text-5xl tracking-tight">
            {t.name} Video Template
          </h1>
          <p className="text-muted-foreground mt-4 text-lg">{t.description}</p>

          <div className="mt-8 aspect-video w-full overflow-hidden rounded-2xl bg-black">
            <video
              src={t.exampleVideoUrl}
              poster={t.poster}
              controls
              loop
              playsInline
              preload="metadata"
              className="size-full object-cover"
            />
          </div>
          <p className="mt-2 text-xs opacity-60">
            Mock preview — 16:9 sample MP4, not an AI-generated result.
          </p>

          <div className="mt-10 grid gap-8 md:grid-cols-2">
            <div>
              <h2 className="font-medium">About this template</h2>
              <p className="text-muted-foreground mt-3 text-sm leading-6">
                {t.longDescription || t.description}
              </p>

              <h2 className="mt-6 font-medium">Best for</h2>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
                {t.useCases.map((useCase) => (
                  <li key={useCase}>{useCase}</li>
                ))}
              </ul>

              <a
                href={videoCreateHref(t.slug)}
                className="bg-foreground text-background mt-6 inline-block rounded-full px-6 py-3 text-sm font-medium"
              >
                Generate this video — ${videoSite.priceUsd}
              </a>
            </div>
            <div>
              <h2 className="font-medium">Specs</h2>
              <ul className="mt-3 space-y-2 text-sm">
                <li>Aspect ratio: {t.aspectRatio} (default)</li>
                <li>Duration: {t.durationSeconds}s</li>
                <li>Price: ${videoSite.priceUsd} per video</li>
                <li>Reference image: optional</li>
                <li>Tags: {t.tags.join(', ')}</li>
              </ul>

              <h2 className="mt-6 font-medium">Template prompt</h2>
              <p className="bg-muted mt-3 rounded-xl p-4 text-sm leading-6">
                {t.prompt}
              </p>
              <p className="text-muted-foreground mt-2 text-xs">
                Applied automatically when you generate — no prompt editing
                required.
              </p>
            </div>
          </div>

          <div className="mt-12 border-t pt-8">
            <h2 className="font-medium">How to make a {t.name} video</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6">
              <li>Open the generator and select the {t.name} template.</li>
              <li>
                Optionally upload a reference image — a product photo or
                character shot that should appear in the scene.
              </li>
              <li>
                Keep 16:9 for landscape, or switch to 9:16, then press Generate.
              </li>
              <li>
                Preview the result here and download it from My Videos. The
                current Mock provider returns a sample clip until a real
                provider is connected.
              </li>
            </ol>
          </div>

          {related.length > 0 && (
            <div className="mt-12 border-t pt-8">
              <h2 className="font-medium">Related video templates</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                {related.map((item) => (
                  <Link
                    key={item.slug}
                    href={`/templates/${item.slug}`}
                    className="hover:bg-muted/50 rounded-2xl border p-5 transition-colors"
                  >
                    <p className="text-xs tracking-wide uppercase opacity-60">
                      {item.category}
                    </p>
                    <p className="mt-1 font-medium">{item.name}</p>
                    <p className="text-muted-foreground mt-2 text-sm">
                      {item.description}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}

export const Route = createFileRoute('/templates/$slug')({
  loader: ({ params }) => {
    const t = getVideoTemplate(params.slug);
    if (!t) throw notFound();
    return { t, locale: getLocale() };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { t, locale } = loaderData;
    return {
      meta: videoSeoMeta({
        title: `${t.name} Video Template — ${t.category} AI Video | ${videoSite.brandName}`,
        description:
          t.seoDescription ||
          `${t.description} See the template prompt, use cases and how to generate a ${t.name.toLowerCase()} video in 16:9 or 9:16.`,
        path: `/templates/${t.slug}`,
        locale,
      }),
      links: videoSeoLinks(`/templates/${t.slug}`, locale),
      scripts: [
        {
          type: 'application/ld+json',
          children: JSON.stringify(
            breadcrumbJsonLd(
              [
                { name: 'Home', path: '/' },
                { name: 'Video templates', path: '/templates' },
                {
                  name: `${t.name} video template`,
                  path: `/templates/${t.slug}`,
                },
              ],
              locale
            )
          ),
        },
      ],
    };
  },
  component: TemplateDetailPage,
});
