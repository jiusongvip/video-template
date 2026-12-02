import { envConfigs } from '@/config';
import { locales, localizeHref, localizeUrl } from '@/paraglide/runtime.js';

import { videoSite } from './config';
import { videoTemplates } from './templates';

/**
 * SEO helpers shared by every public page of the video template.
 *
 * All copy comes from `videoSite.seo` / `videoTemplates`, so a new vertical
 * only edits those two files and the metadata, Open Graph tags, canonical
 * URLs, hreflang alternates and JSON-LD stay correct.
 *
 * Video copy currently ships in English only (`videoSite.indexableLocales`),
 * so /zh pages canonicalize to the English page instead of claiming a
 * translated alternates that does not exist. Add 'zh' to indexableLocales
 * once the copy is translated and every signal follows automatically.
 */

type Locale = (typeof locales)[number];

const contentLocales = videoSite.indexableLocales as readonly string[];

/** Locale whose copy is actually written, used for canonical/JSON-LD URLs. */
function contentLocale(locale: string): string {
  return contentLocales.includes(locale) ? locale : contentLocales[0] || 'en';
}

/** Absolute URL for a locale-free path (`/` → app URL). */
export function videoUrl(path = '/'): string {
  const clean = path === '/' ? '' : path;
  return `${envConfigs.app_url}${clean}`;
}

/** Absolute URL for `path` in the given locale (`/pricing` → `/zh/pricing`). */
export function localizedVideoUrl(path: string, locale = 'en'): string {
  return localizeUrl(videoUrl(path), { locale: locale as Locale }).href;
}

/** Canonical + hreflang links for a video page (see contentLocales above). */
export function videoSeoLinks(path: string, locale = 'en') {
  const canonicalLocale = contentLocale(locale);
  return [
    { rel: 'canonical', href: localizedVideoUrl(path, canonicalLocale) },
    ...contentLocales.map((loc) => ({
      rel: 'alternate',
      hrefLang: loc,
      href: localizedVideoUrl(path, loc),
    })),
    {
      rel: 'alternate',
      hrefLang: 'x-default',
      href: localizedVideoUrl(path, contentLocales[0] || 'en'),
    },
  ];
}

/**
 * Title/description plus Open Graph and Twitter tags. The OG image is the
 * branded 1200×630 PNG in `public/` — raster, because most social platforms
 * do not render SVG previews.
 */
export function videoSeoMeta(opts: {
  title: string;
  description: string;
  path: string;
  locale?: string;
  /** `og:type` — use `article` for posts; defaults to `website`. */
  type?: string;
  /** Add `noindex, nofollow` for private pages. */
  noindex?: boolean;
}) {
  const locale = opts.locale || 'en';
  const canonicalLocale = contentLocale(locale);
  const url = localizedVideoUrl(opts.path, canonicalLocale);
  const image = `${envConfigs.app_url}${videoSite.seo.ogImage}`;
  const alternateLocales = contentLocales.filter((l) => l !== canonicalLocale);
  return [
    { title: opts.title },
    { name: 'description', content: opts.description },
    {
      name: 'robots',
      content: opts.noindex ? 'noindex, nofollow' : 'index, follow',
    },
    { property: 'og:type', content: opts.type || 'website' },
    { property: 'og:site_name', content: videoSite.brandName },
    { property: 'og:title', content: opts.title },
    { property: 'og:description', content: opts.description },
    { property: 'og:url', content: url },
    { property: 'og:image', content: image },
    { property: 'og:image:alt', content: videoSite.seo.ogImageAlt },
    { property: 'og:image:width', content: '1200' },
    { property: 'og:image:height', content: '630' },
    {
      property: 'og:locale',
      content: canonicalLocale === 'zh' ? 'zh_CN' : 'en_US',
    },
    ...alternateLocales.map((loc) => ({
      property: 'og:locale:alternate',
      content: loc === 'zh' ? 'zh_CN' : 'en_US',
    })),
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: opts.title },
    { name: 'twitter:description', content: opts.description },
    { name: 'twitter:image', content: image },
    { name: 'twitter:image:alt', content: videoSite.seo.ogImageAlt },
  ];
}

/** Link back to the generator with the locale prefix and the template preselected. */
export function videoCreateHref(slug: string): string {
  return `${localizeHref('/')}?template=${encodeURIComponent(slug)}#create`;
}

/** WebSite + SoftwareApplication graph for the landing page. */
export function videoHomeJsonLd(locale = 'en') {
  const loc = contentLocale(locale);
  const url = localizedVideoUrl('/', loc);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: videoSite.brandName,
        url,
        description: videoSite.seo.homeDescription,
        inLanguage: loc,
      },
      {
        '@type': 'SoftwareApplication',
        name: videoSite.brandName,
        applicationCategory: 'MultimediaApplication',
        operatingSystem: 'Web',
        url,
        description: videoSite.seo.homeDescription,
        offers: {
          '@type': 'Offer',
          price: videoSite.priceUsd,
          priceCurrency: 'USD',
        },
        featureList: [
          'Reusable 16:9 video templates',
          'Optional reference image upload',
          '16:9 and 9:16 output',
          'Pay-per-video generation, no subscription',
        ],
      },
    ],
  };
}

/** FAQPage JSON-LD — only render it on pages that actually show the FAQ. */
export function faqJsonLd(items: readonly (readonly [string, string])[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(([name, text]) => ({
      '@type': 'Question',
      name,
      acceptedAnswer: { '@type': 'Answer', text },
    })),
  };
}

/** ItemList JSON-LD for the template gallery. */
export function videoTemplatesJsonLd(locale = 'en') {
  const loc = contentLocale(locale);
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'AI video templates',
    itemListElement: videoTemplates.map((t, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: `${t.name} video template`,
      url: localizedVideoUrl(`/templates/${t.slug}`, loc),
    })),
  };
}

/** BreadcrumbList JSON-LD for detail pages. */
export function breadcrumbJsonLd(
  items: { name: string; path: string }[],
  locale = 'en'
) {
  const loc = contentLocale(locale);
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: localizedVideoUrl(item.path, loc),
    })),
  };
}
