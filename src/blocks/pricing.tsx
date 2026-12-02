'use client';

import { useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';

import { useSession } from '@/core/auth/client';
import { useRouter } from '@/core/i18n/navigation';
import { PaymentType } from '@/core/payment/types';
import { pricingCatalog } from '@/config/pricing';
import { apiPost } from '@/lib/api-client';
import { currentPathWithQuery } from '@/lib/redirect';
import { m } from '@/paraglide/messages.js';
import { getLocale } from '@/paraglide/runtime.js';
import { usePublicConfig } from '@/hooks/use-public-config';
import { useRedeemedPlan } from '@/hooks/use-redeemed-plan';
import {
  PaymentProviderModal,
  type PaymentProvider,
} from '@/components/payment-provider-modal';
import {
  PricingTable,
  type PricingGroup,
  type PricingPlan,
} from '@/components/pricing-table';
import { videoSite } from '@/content/video/config';

const ALL_PROVIDERS: PaymentProvider[] = [
  'stripe',
  'creem',
  'paypal',
  'alipay',
  'wechat',
];

function formatMoney(cents: number, currency: string) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
    minimumFractionDigits: 2,
  }).format(cents / 100);
}

export function Pricing({ title }: { title?: string } = {}) {
  const router = useRouter();
  const { data: session } = useSession();
  const redeemed = useRedeemedPlan(!!session?.user);

  const { data: configsData } = usePublicConfig();
  const configs = configsData ?? {};
  const [modalOpen, setModalOpen] = useState(false);
  const [pendingPlan, setPendingPlan] = useState<PricingPlan | null>(null);
  const [loadingProvider, setLoadingProvider] =
    useState<PaymentProvider | null>(null);

  const enabledProviders = useMemo<PaymentProvider[]>(
    () => ALL_PROVIDERS.filter((p) => configs[`${p}_enabled`] === 'true'),
    [configs]
  );

  /**
   * Videos are sold one at a time. Products named `video_*` in
   * src/config/pricing.ts appear here; the catalog's `credits` field is only
   * the internal generation unit (1 = one video) and is never shown. The
   * checkout API reads the price from that same catalog, never this page.
   */
  const groups: PricingGroup[] = useMemo(() => {
    const videos = Object.values(pricingCatalog).filter(
      (product) =>
        product.type === PaymentType.ONE_TIME &&
        product.kind !== 'guest_post' &&
        product.productId.startsWith('video_')
    );
    return [
      {
        key: 'video',
        label: 'Per video',
        plans: videos.map((product, index) => ({
          id: product.productId,
          name: product.planName,
          description: product.description,
          price: formatMoney(product.priceInCents, product.currency),
          features: [
            'Any video template',
            '16:9 or 9:16 output',
            'Download from My Videos',
            'One-time purchase — no subscription',
          ],
          featured: index === 0,
          badge: index === 0 ? 'Pay as you go' : undefined,
          productId: product.productId,
          productName: product.productName,
          priceInCents: product.priceInCents,
          currency: product.currency,
          credits: product.credits,
          buttonText: 'Buy video',
        })),
      },
    ];
  }, []);

  const checkoutMutation = useMutation({
    mutationFn: ({
      plan,
      provider,
    }: {
      plan: PricingPlan;
      provider: PaymentProvider;
    }) =>
      apiPost<{ checkout_url?: string }>('/api/payment/checkout', {
        product_id: plan.productId,
        product_name: plan.productName || plan.name,
        plan_name: plan.plan?.name || plan.name,
        price: plan.priceInCents,
        currency: plan.currency || 'usd',
        type: plan.plan ? 'subscription' : 'one-time',
        description: plan.name,
        plan: plan.plan,
        credits: plan.credits,
        credits_valid_days: plan.creditsValidDays,
        payment_provider: provider,
        // Land on the order list so the user sees the payment they just made.
        redirect: '/settings/payments',
        locale: getLocale(),
      }),
    onSuccess: (data) => {
      if (!data?.checkout_url) {
        toast.error('Checkout failed');
        setLoadingProvider(null);
        return;
      }
      window.location.href = data.checkout_url;
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Checkout failed');
      setLoadingProvider(null);
    },
  });

  function startCheckout(plan: PricingPlan, provider: PaymentProvider) {
    setLoadingProvider(provider);
    checkoutMutation.mutate({ plan, provider });
  }

  async function handleCheckout(plan: PricingPlan) {
    if (!session?.user) {
      const callbackUrl = encodeURIComponent(currentPathWithQuery('/pricing'));
      router.push(`/sign-in?callbackUrl=${callbackUrl}`);
      return;
    }

    const selectEnabled = configs.select_payment_enabled === 'true';
    const defaultProvider = (configs.default_payment_provider ||
      enabledProviders[0] ||
      'stripe') as PaymentProvider;

    if (selectEnabled && enabledProviders.length > 1) {
      setPendingPlan(plan);
      setModalOpen(true);
      return;
    }

    await startCheckout(plan, defaultProvider);
  }

  function handleProviderSelect(provider: PaymentProvider) {
    if (!pendingPlan) return;
    startCheckout(pendingPlan, provider);
  }

  return (
    <section
      id="pricing"
      className="border-border border-t px-4 py-24 sm:py-32"
    >
      <div className="mx-auto max-w-5xl">
        <div className="mb-16 text-center">
          <h1 className="font-serif text-4xl font-normal tracking-tight sm:text-5xl">
            {title ?? 'AI video pricing'}
          </h1>
          <p className="text-muted-foreground mx-auto mt-5 max-w-2xl">
            {videoSite.seo.pricingDescription}
          </p>
          <p className="text-muted-foreground mt-2 text-sm">
            ${videoSite.priceUsd} per video · one-time purchase
          </p>
        </div>
        {redeemed && (
          <p className="bg-muted text-muted-foreground mx-auto -mt-10 mb-10 max-w-2xl rounded-lg px-4 py-3 text-center text-sm">
            {m['landing.pricing.redeemed_notice']({
              plan: redeemed.planName,
              date: new Date(redeemed.currentPeriodEnd).toLocaleDateString(),
            })}
          </p>
        )}
        {groups[0]?.plans.length ? (
          <PricingTable groups={groups} onCheckout={handleCheckout} />
        ) : (
          <p className="text-muted-foreground text-center">
            No video products are configured yet.
          </p>
        )}
      </div>

      <PaymentProviderModal
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open);
          if (!open) {
            setPendingPlan(null);
            setLoadingProvider(null);
          }
        }}
        providers={enabledProviders.length ? enabledProviders : ['stripe']}
        loadingProvider={loadingProvider}
        onSelect={handleProviderSelect}
        planName={pendingPlan?.name}
        price={pendingPlan?.price}
      />
    </section>
  );
}
