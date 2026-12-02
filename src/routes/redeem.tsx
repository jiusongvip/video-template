import { createFileRoute, redirect } from '@tanstack/react-router';

import { normalizeRedeemCode } from '@/lib/redeem-code';

/**
 * Shareable redeem link: /redeem?code=XXXX-XXXX-XXXX. Forwards to the
 * Redeem page in the user center with the code filled in; signed-out visitors go through
 * sign-in first (the settings layout keeps the destination). Nothing is
 * redeemed until the user presses the button.
 */
export const Route = createFileRoute('/redeem')({
  beforeLoad: ({ location }) => {
    const raw = new URLSearchParams(location.searchStr).get('code');
    const code = normalizeRedeemCode(raw);
    throw redirect({
      to: '/settings/redeem',
      search: { code: code ?? undefined },
      replace: true,
    });
  },
});
