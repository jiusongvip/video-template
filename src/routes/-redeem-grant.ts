import { tDynamic } from '@/core/i18n/dynamic';
import { m } from '@/paraglide/messages.js';

/** What a redemption granted, as the user center and the admin show it. */
export interface RedemptionGrant {
  planName: string;
  credits: number;
  durationCount: number | null;
  durationUnit: string | null;
  creditsValidDays: number | null;
}

/** "Starter × 3 months · 15,000 credits" / "1,000 credits (30 days)" */
export function redemptionGrantText(r: RedemptionGrant) {
  const credits = r.credits.toLocaleString();
  const plan =
    r.planName && r.durationCount && r.durationUnit
      ? m['settings.redeem.plan_duration']({
          plan: r.planName,
          count: r.durationCount,
          unit: tDynamic(`settings.redeem.unit_${r.durationUnit}`),
        })
      : r.planName;
  const creditsText = !r.credits
    ? ''
    : r.creditsValidDays
      ? m['settings.redeem.credits_days']({ credits, days: r.creditsValidDays })
      : m['settings.redeem.credits']({ credits });
  return [plan, creditsText].filter(Boolean).join(' · ') || '—';
}
