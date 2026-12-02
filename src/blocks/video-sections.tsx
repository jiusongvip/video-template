import {
  ArrowRight,
  Check,
  Clock,
  CreditCard,
  Download,
  ImagePlus,
  Layers,
  MonitorPlay,
  Sparkles,
  Wand2,
  Zap,
} from 'lucide-react';

import { Link } from '@/core/i18n/navigation';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { videoSite } from '@/content/video/config';
import { videoCreateHref } from '@/content/video/seo';
import { videoTemplates } from '@/content/video/templates';

export function VideoHero() {
  const highlights = [
    'Reusable 16:9 templates',
    'Optional reference image',
    `$${videoSite.priceUsd} per video`,
  ];

  return (
    <section className="from-muted/70 via-background to-background bg-gradient-to-b px-4 pt-16 pb-10 text-center sm:pt-24">
      <div className="mx-auto max-w-4xl">
        <span className="inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-medium tracking-[0.15em] uppercase">
          <Sparkles className="size-3.5" />
          {videoSite.brandName} · Mock preview
        </span>
        <h1 className="mx-auto mt-6 max-w-3xl font-serif text-5xl tracking-tight sm:text-6xl">
          {videoSite.heroTitle}
        </h1>
        <p className="text-muted-foreground mx-auto mt-5 max-w-2xl text-lg">
          {videoSite.heroSubtitle}
        </p>
        <ul className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm">
          {highlights.map((highlight) => (
            <li key={highlight} className="flex items-center gap-2">
              <Check className="size-4" />
              {highlight}
            </li>
          ))}
        </ul>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <a
            href="#create"
            className="bg-foreground text-background inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-medium"
          >
            Create a video
            <ArrowRight className="size-4" />
          </a>
          <Link
            href="/templates"
            className="rounded-full border px-6 py-3 text-sm font-medium"
          >
            Browse templates
          </Link>
        </div>
      </div>
    </section>
  );
}

export function VideoTemplateWall() {
  return (
    <section className="px-4 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-[0.2em] uppercase opacity-60">
              Examples
            </p>
            <h2 className="mt-2 font-serif text-4xl tracking-tight">
              Video templates
            </h2>
            <p className="text-muted-foreground mt-3 max-w-2xl">
              Every template ships a pre-written prompt, 16:9 framing and a
              5-second cut. Start from one and swap in your product, character
              or scene.
            </p>
          </div>
          <Link href="/templates" className="text-sm underline">
            See all templates
          </Link>
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {videoTemplates.map((t) => (
            <article
              key={t.slug}
              className="group overflow-hidden rounded-2xl border"
            >
              <div className="relative aspect-video w-full overflow-hidden bg-black">
                <video
                  src={t.exampleVideoUrl}
                  poster={t.poster}
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                />
                <span className="absolute bottom-2 left-2 rounded bg-black/70 px-2 py-1 text-xs text-white">
                  16:9 · {t.durationSeconds}s · Mock
                </span>
                <span className="absolute top-2 right-2 rounded-full bg-black/60 px-2 py-1 text-[10px] tracking-wide text-white uppercase">
                  {t.category}
                </span>
              </div>
              <div className="p-5">
                <h3 className="font-medium">{t.name}</h3>
                <p className="text-muted-foreground mt-2 text-sm">
                  {t.description}
                </p>
                <div className="mt-4 flex gap-4 text-sm">
                  <Link href={`/templates/${t.slug}`} className="underline">
                    Details
                  </Link>
                  <a href={videoCreateHref(t.slug)} className="underline">
                    Use template
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const specs = [
  {
    label: 'Input',
    icon: ImagePlus,
    title: '1 template + optional photo',
    description:
      'Pick a template, then add a reference photo of the product, character or scene you want.',
  },
  {
    label: 'Output',
    icon: MonitorPlay,
    title: '16:9 or 9:16 MP4',
    description:
      'A 5-second clip in the default 16:9 frame, or switch to vertical 9:16 for Reels and Shorts.',
  },
  {
    label: 'Time',
    icon: Clock,
    title: 'Instant mock preview',
    description:
      'The mock provider returns a playable sample in seconds. A real provider plugs into the same task flow.',
  },
  {
    label: 'Price',
    icon: CreditCard,
    title: `$${videoSite.priceUsd} per video`,
    description: 'One video per purchase, paid once. No subscription.',
  },
];

export function VideoSpecs() {
  return (
    <section className="bg-muted/40 border-y px-4 py-14">
      <div className="mx-auto grid max-w-6xl gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {specs.map((spec) => (
          <div key={spec.label}>
            <div className="text-muted-foreground flex items-center gap-2 text-[11px] font-semibold tracking-[0.18em] uppercase">
              <spec.icon className="size-4" />
              {spec.label}
            </div>
            <h3 className="mt-3 font-medium">{spec.title}</h3>
            <p className="text-muted-foreground mt-2 text-sm leading-6">
              {spec.description}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function VideoHowItWorks() {
  const steps = [
    {
      title: 'Pick a template',
      description:
        'Choose from the reusable template library — each one pre-fills the prompt, duration and 16:9 framing.',
      icon: Layers,
    },
    {
      title: 'Add a reference image',
      description:
        'Optional: upload a product photo or character shot so the scene matches what you are selling.',
      icon: ImagePlus,
    },
    {
      title: 'Generate and download',
      description:
        'The mock returns a playable 16:9 preview in seconds. Download it from My Videos, or plug in a real provider.',
      icon: Wand2,
    },
  ];

  return (
    <section className="px-4 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-[0.2em] uppercase opacity-60">
            Workflow
          </p>
          <h2 className="mt-2 font-serif text-4xl tracking-tight">
            How it works
          </h2>
          <p className="text-muted-foreground mt-3">
            Three steps, no editing, no prompt writing.
          </p>
        </div>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {steps.map((step, index) => (
            <div
              key={step.title}
              className="bg-background relative rounded-2xl border p-6"
            >
              <div className="flex items-center justify-between">
                <span className="bg-muted flex size-10 items-center justify-center rounded-full">
                  <step.icon className="size-5" />
                </span>
                <span className="text-muted-foreground font-serif text-3xl italic opacity-40">
                  0{index + 1}
                </span>
              </div>
              <h3 className="mt-5 font-medium">{step.title}</h3>
              <p className="text-muted-foreground mt-2 text-sm leading-6">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const features = [
  {
    title: 'Just pick a template',
    description:
      'Six ready formats for ads, social, explainers, travel, food and pets.',
    icon: Layers,
  },
  {
    title: 'Optional reference image',
    description:
      'Add a product or character photo to anchor the subject before you generate.',
    icon: ImagePlus,
  },
  {
    title: 'No prompt writing',
    description:
      'The story, camera movement and lighting are already written for each template.',
    icon: Wand2,
  },
  {
    title: '16:9 or 9:16',
    description:
      'Landscape by default for YouTube and landing pages; vertical in one click.',
    icon: MonitorPlay,
  },
  {
    title: 'Reusable library',
    description:
      'Swap the product or scene, keep the format — every template is a repeatable recipe.',
    icon: Zap,
  },
  {
    title: 'Pay per video',
    description:
      'One price across every template. Buy a video when you need one — no subscription.',
    icon: CreditCard,
  },
  {
    title: 'Download and reuse',
    description:
      'Every finished video lands in My Videos, ready to download and post.',
    icon: Download,
  },
  {
    title: 'Launch a new vertical',
    description:
      'Change two config files to rebrand the whole site for a new video niche.',
    icon: Sparkles,
  },
];

export function VideoFeatures() {
  return (
    <section className="bg-muted/40 px-4 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-[0.2em] uppercase opacity-60">
            Overview
          </p>
          <h2 className="mt-2 font-serif text-4xl tracking-tight">
            What is {videoSite.brandName}?
          </h2>
          <p className="text-muted-foreground mt-3">
            A template-based video generator: pick a format, add a photo if you
            want one, and get a finished clip without editing.
          </p>
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature) => (
            <div
              key={feature.title}
              className="bg-background rounded-2xl border p-6"
            >
              <feature.icon className="text-muted-foreground size-5" />
              <h3 className="mt-4 font-medium">{feature.title}</h3>
              <p className="text-muted-foreground mt-2 text-sm leading-6">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const useCases = [
  {
    title: 'Product launch ads',
    description:
      'Clean studio-style hero shots for launch pages, marketplace listings and paid social.',
  },
  {
    title: 'Social media clips',
    description:
      'Punchy openers with space for a headline — built for feeds that scroll fast.',
  },
  {
    title: 'Explainer and presenter videos',
    description:
      'Presenter-led scenes for course intros, feature walkthroughs and announcements.',
  },
  {
    title: 'Travel and hospitality',
    description:
      'Cinematic sweeps and golden-hour colour for destination pages and hotel promos.',
  },
  {
    title: 'Food and restaurant promos',
    description:
      'Close-up texture, steam and slow rotation for menus, delivery apps and ads.',
  },
  {
    title: 'Pets and everyday moments',
    description:
      'Warm, natural-light scenes for social posts, greeting videos and pet brands.',
  },
];

export function VideoUseCases() {
  return (
    <section className="px-4 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-[0.2em] uppercase opacity-60">
            Use cases
          </p>
          <h2 className="mt-2 font-serif text-4xl tracking-tight">
            What you can create
          </h2>
          <p className="text-muted-foreground mt-3">
            The template library covers the formats small teams reach for most —
            ads, social clips, explainers and lifestyle footage.
          </p>
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {useCases.map((useCase) => (
            <div
              key={useCase.title}
              className="bg-muted/30 rounded-2xl border p-6"
            >
              <h3 className="font-medium">{useCase.title}</h3>
              <p className="text-muted-foreground mt-2 text-sm leading-6">
                {useCase.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function VideoPricingTeaser() {
  return (
    <section className="bg-muted/40 border-y px-4 py-16 sm:py-20">
      <div className="bg-background mx-auto grid max-w-5xl items-center gap-8 rounded-3xl border p-8 md:grid-cols-2 md:p-12">
        <div>
          <p className="text-xs font-medium tracking-[0.2em] uppercase opacity-60">
            Pricing
          </p>
          <h2 className="mt-2 font-serif text-4xl tracking-tight">
            Pay per video, not per seat
          </h2>
          <p className="text-muted-foreground mt-3 leading-7">
            Buy a video when you need one. Every template has the same price,
            and there is no subscription to cancel.
          </p>
          <Link
            href="/pricing"
            className="mt-6 inline-flex items-center gap-2 text-sm font-medium underline underline-offset-4"
          >
            See all pricing
            <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="rounded-2xl border p-6 sm:p-8">
          <p className="text-sm font-medium">One video</p>
          <p className="mt-2 font-serif text-5xl tracking-tight">
            ${videoSite.priceUsd}
          </p>
          <p className="text-muted-foreground mt-1 text-sm">
            Any template · 16:9 or 9:16
          </p>
          <ul className="mt-5 space-y-2 text-sm">
            <li className="flex items-center gap-2">
              <Check className="size-4" />
              Works with every template
            </li>
            <li className="flex items-center gap-2">
              <Check className="size-4" />
              One-time purchase, no subscription
            </li>
            <li className="flex items-center gap-2">
              <Check className="size-4" />
              Failed generations are refunded
            </li>
          </ul>
          <Link
            href="/pricing"
            className="bg-foreground text-background mt-6 inline-flex w-full items-center justify-center rounded-full px-5 py-2.5 text-sm font-medium"
          >
            Buy a video
          </Link>
        </div>
      </div>
    </section>
  );
}

export const videoFaqItems: [string, string][] = [
  [
    'What aspect ratio do videos use?',
    '16:9 by default. Switch to 9:16 for vertical in the generator — the template, prompt and price stay the same.',
  ],
  [
    'Can I upload a reference image?',
    `Yes, and no account is needed to upload. Each generation accepts optional reference images (${videoSite.referenceImageLimit} by default) — a product photo, character shot or scene to anchor the look.`,
  ],
  [
    'Is this a real AI video?',
    'Not yet. This template ships with a Mock provider: generation simulates progress and returns a sample 16:9 MP4 so the full product flow (orders, tasks, My Videos) can be tested. Replace the mock in src/routes/api/video/generate.ts with Kie / Fal / Replicate to go live.',
  ],
  [
    'How much does a video cost?',
    `$${videoSite.priceUsd} per video, paid once. There is no subscription — buy another video whenever you need one.`,
  ],
  [
    'Do I need editing or design skills?',
    'No. Templates come with ready-written prompts, framing and duration. Choose a template, optionally add a reference image, and generate.',
  ],
  [
    'Can I reuse the same template for a different product?',
    'Yes. The template fixes the style, not the subject. Swap the reference image or pick a related template to keep the same format with a new product, character or scene.',
  ],
  [
    'How do I launch a new video niche with this template?',
    'Edit src/content/video/config.ts (brand, SEO copy, price, ratio) and src/content/video/templates.ts (names, prompts, long descriptions). Pages, player, metadata, sitemap and API all read from those two files.',
  ],
];

export function VideoFaq() {
  return (
    <section id="faq" className="px-4 py-16 sm:py-20">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-medium tracking-[0.2em] uppercase opacity-60">
          Questions
        </p>
        <h2 className="mt-2 font-serif text-4xl tracking-tight">FAQ</h2>
        <Accordion className="mt-6">
          {videoFaqItems.map(([question, answer]) => (
            <AccordionItem key={question} value={question}>
              <AccordionTrigger className="cursor-pointer py-5 text-left text-base font-medium hover:no-underline">
                {question}
              </AccordionTrigger>
              <AccordionContent className="text-muted-foreground pb-5 leading-6">
                {answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}

export function VideoFinalCta() {
  return (
    <section className="px-4 py-16 sm:py-20">
      <div className="bg-foreground text-background mx-auto max-w-5xl rounded-3xl px-6 py-16 text-center">
        <h2 className="mx-auto max-w-2xl font-serif text-4xl tracking-tight italic sm:text-5xl">
          Your next video is one template away.
        </h2>
        <p className="text-background/70 mx-auto mt-4 max-w-xl">
          Pick a template, add a photo if you like, and generate a playable
          preview in seconds.
        </p>
        <a
          href="#create"
          className="bg-background text-foreground mt-8 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-medium"
        >
          Create a video
          <ArrowRight className="size-4" />
        </a>
      </div>
    </section>
  );
}
