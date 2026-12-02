import { createFileRoute, notFound } from '@tanstack/react-router';

import { Link } from '@/core/i18n/navigation';
import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import { getVideoTemplate } from '@/content/video/templates';
import { videoSite } from '@/content/video/config';

function TemplateDetailPage() {
  const { slug } = Route.useParams();
  const t = getVideoTemplate(slug);
  if (!t) throw notFound();
  return (
    <div className="bg-background text-foreground flex min-h-screen flex-col">
      <Header />
      <main className="flex-1 px-4 py-16">
        <div className="mx-auto max-w-4xl">
          <Link href="/templates" className="text-sm underline">← All templates</Link>
          <p className="mt-6 text-xs uppercase tracking-wide opacity-60">{t.category}</p>
          <h1 className="mt-2 font-serif text-5xl tracking-tight">{t.name} Video Template</h1>
          <p className="text-muted-foreground mt-4 text-lg">{t.description}</p>

          <div className="mt-8 aspect-video w-full overflow-hidden rounded-2xl bg-black">
            <video src={t.exampleVideoUrl} poster={t.poster} controls loop playsInline preload="metadata" className="size-full object-cover" />
          </div>
          <p className="mt-2 text-xs opacity-60">Mock preview — 16:9 sample MP4, not an AI-generated result.</p>

          <div className="mt-10 grid gap-8 md:grid-cols-2">
            <div>
              <h2 className="font-medium">Prompt</h2>
              <p className="bg-muted mt-3 rounded-xl p-4 text-sm leading-6">{t.prompt}</p>
              <a href={`/?template=${t.slug}#create`} className="bg-foreground text-background mt-5 inline-block rounded-full px-6 py-3 text-sm font-medium">
                Generate this video — {t.credits} credits
              </a>
            </div>
            <div>
              <h2 className="font-medium">Specs</h2>
              <ul className="mt-3 space-y-2 text-sm">
                <li>Aspect ratio: {t.aspectRatio} (default)</li>
                <li>Duration: {t.durationSeconds}s</li>
                <li>Credits: {t.credits}</li>
                <li>Tags: {t.tags.join(', ')}</li>
              </ul>
              <h2 className="mt-6 font-medium">Use cases</h2>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
                {t.useCases.map((u) => <li key={u}>{u}</li>)}
              </ul>
            </div>
          </div>

          <div className="mt-12 border-t pt-8">
            <h2 className="font-medium">How to make a {t.name} video</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6">
              <li>Open the generator and select the {t.name} template.</li>
              <li>Adjust the prompt to your subject, product or scene.</li>
              <li>Keep 16:9 for landscape, or switch ratio in the generator.</li>
              <li>Generate — Mock returns instantly; a real provider uses the same steps.</li>
            </ol>
          </div>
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
    return { t };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.t.name} Video Template — ${videoSite.brandName}` },
          { name: 'description', content: loaderData.t.description },
        ]
      : [],
  }),
  component: TemplateDetailPage,
});
