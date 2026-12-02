import { Link } from '@/core/i18n/navigation';
import { videoSite } from '@/content/video/config';
import { videoTemplates } from '@/content/video/templates';

export function VideoHero() {
  return (
    <section className="px-4 pt-20 pb-10 text-center">
      <p className="text-sm font-medium tracking-wide uppercase opacity-70">
        {videoSite.brandName} · 16:9 by default · Mock preview
      </p>
      <h1 className="mx-auto mt-4 max-w-3xl font-serif text-5xl tracking-tight sm:text-6xl">
        {videoSite.heroTitle}
      </h1>
      <p className="text-muted-foreground mx-auto mt-5 max-w-2xl text-lg">
        {videoSite.heroSubtitle}
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <a href="#create" className="bg-foreground text-background rounded-full px-6 py-3 text-sm font-medium">Create a video</a>
        <Link href="/templates" className="rounded-full border px-6 py-3 text-sm font-medium">Browse templates</Link>
      </div>
    </section>
  );
}

export function VideoTemplateWall() {
  return (
    <section className="px-4 py-16">
      <div className="mx-auto max-w-6xl">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-serif text-4xl tracking-tight">Video templates</h2>
          <Link href="/templates" className="text-sm underline">See all</Link>
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {videoTemplates.map((t) => (
            <article key={t.slug} className="overflow-hidden rounded-2xl border">
              <div className="relative aspect-video w-full overflow-hidden bg-black">
                <video src={t.exampleVideoUrl} poster={t.poster} muted loop playsInline preload="metadata" className="size-full object-cover" />
                <span className="absolute bottom-2 left-2 rounded bg-black/70 px-2 py-1 text-xs text-white">16:9 · {t.durationSeconds}s · Mock</span>
              </div>
              <div className="p-5">
                <p className="text-xs uppercase tracking-wide opacity-60">{t.category}</p>
                <h3 className="mt-1 font-medium">{t.name}</h3>
                <p className="text-muted-foreground mt-2 text-sm">{t.description}</p>
                <div className="mt-4 flex gap-3 text-sm">
                  <Link href={`/templates/${t.slug}`} className="underline">Details</Link>
                  <a href={`/?template=${t.slug}#create`} className="underline">Use template</a>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export const videoFaqItems: [string, string][] = [
  ['What aspect ratio do videos use?', '16:9 by default. The template config also supports 9:16 and 1:1 — change videoSite.defaultAspectRatio in src/content/video/config.ts to switch a vertical.'],
  ['Is this a real AI video?', 'Not yet. This template ships with a Mock provider: generation simulates progress and returns a sample 16:9 MP4 so the full product flow (credits, tasks, My Videos) can be tested. Replace the mock in src/routes/api/video/generate.ts with Kie / Fal / Replicate to go live.'],
  ['How many credits does a video cost?', `${videoSite.creditsPerVideo} credits per video. The starter pack is $${videoSite.packPriceUsd} for ${videoSite.packCredits} credits.`],
  ['How do I launch a new vertical?', 'Edit only src/content/video/config.ts (brand, price, ratio) and src/content/video/templates.ts (names, prompts, posters). Pages, player and API read from those two files.'],
];

export function VideoFaq() {
  return (
    <section className="px-4 py-16">
      <div className="mx-auto max-w-3xl">
        <h2 className="font-serif text-4xl tracking-tight">FAQ</h2>
        <div className="mt-8 space-y-6">
          {videoFaqItems.map(([q, a]) => (
            <div key={q} className="border-b pb-6">
              <h3 className="font-medium">{q}</h3>
              <p className="text-muted-foreground mt-2 text-sm leading-6">{a}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function VideoHowItWorks() {
  const steps = [
    ['1. Pick a template', 'Choose from the reusable template library, or start from a prompt.'],
    ['2. Describe your scene', 'The template prompt is pre-filled — tweak the subject, style or setting.'],
    ['3. Generate (Mock)', 'Mock generation returns a playable 16:9 video in seconds. Real providers plug into the same task flow.'],
  ];
  return (
    <section className="bg-muted/40 px-4 py-16">
      <div className="mx-auto max-w-6xl">
        <h2 className="font-serif text-4xl tracking-tight">How it works</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {steps.map(([title, desc]) => (
            <div key={title} className="bg-background rounded-2xl border p-6">
              <h3 className="font-medium">{title}</h3>
              <p className="text-muted-foreground mt-2 text-sm leading-6">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
