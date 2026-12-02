import { getRouteApi } from '@tanstack/react-router';

import { openCookieSettings } from '@/lib/cookie-consent';
import { m } from '@/paraglide/messages.js';
import { usePublicConfig } from '@/hooks/use-public-config';
import { SiteFooter, type FooterColumn } from '@/components/site-footer';
import { videoSite } from '@/content/video/config';

const rootRoute = getRouteApi('__root__');

export function Footer() {
  const cookieConsentEnabled =
    !!rootRoute.useLoaderData()?.cookieConsentEnabled;
  const { data: publicConfig } = usePublicConfig();
  const affiliatesEnabled = publicConfig?.affiliates_enabled === 'true';
  const columns: FooterColumn[] = [
    {
      title: m['landing.footer.feature'](),
      links: [
        {
          label: m['landing.footer.settings'](),
          href: '/settings',
          external: true,
        },
        { label: m['landing.footer.admin'](), href: '/admin', external: true },
      ],
    },
    {
      title: m['landing.footer.resources'](),
      links: [
        { label: m['landing.nav.templates'](), href: '/templates' },
        { label: m['landing.nav.pricing'](), href: '/pricing' },
        // Blog is off by default — see videoSite.blogEnabled.
        ...(videoSite.blogEnabled
          ? [{ label: m['landing.footer.blog'](), href: '/blog' }]
          : []),
        ...(affiliatesEnabled
          ? [{ label: m['landing.footer.affiliates'](), href: '/affiliates' }]
          : []),
      ],
    },
    {
      title: m['landing.footer.legal'](),
      links: [
        { label: m['landing.footer.privacy'](), href: '/privacy-policy' },
        { label: m['landing.footer.terms'](), href: '/terms-of-service' },
        ...(cookieConsentEnabled
          ? [
              {
                label: m['landing.footer.cookie_settings'](),
                onClick: openCookieSettings,
              },
            ]
          : []),
      ],
    },
  ];

  return (
    <SiteFooter
      tagline={m['landing.footer.tagline']()}
      brandName={videoSite.brandName}
      columns={columns}
      showBottomBar={false}
    />
  );
}
