import { m } from '@/paraglide/messages.js';
import { SiteHeader } from '@/components/site-header';
import { videoSite } from '@/content/video/config';

export function Header() {
  const navLinks = [
    { href: '/templates', label: m['landing.nav.templates']() },
    { href: '/pricing', label: m['landing.nav.pricing']() },
    // Blog is off by default — see videoSite.blogEnabled.
    ...(videoSite.blogEnabled
      ? [{ href: '/blog', label: m['landing.nav.blog']() }]
      : []),
  ];

  return <SiteHeader navLinks={navLinks} brandName={videoSite.brandName} />;
}
