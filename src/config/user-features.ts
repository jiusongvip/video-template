/**
 * Optional user-center pages an admin switches at Settings → Users → User
 * Features. Shared by the server (API routes refuse a feature that is off)
 * and the browser (nav entries, widgets), so both use the same default while
 * the setting has never been saved.
 */
export const USER_FEATURES = {
  /** Security page (change password). */
  security_enabled: true,
  /**
   * Generic credits page/history. The video template sells per video, so the
   * remaining video count is shown in the generator instead; the admin can
   * still grant/see the internal ledger.
   */
  credits_enabled: false,
  billing_enabled: true,
  payments_enabled: true,
  /** API Keys page. Off until the project actually offers an API. */
  apikeys_enabled: false,
  /**
   * Redeem codes: the user-center Redeem page and /redeem?code= links.
   * Off until the project hands out codes (admin: Payments → Redeem Codes).
   */
  redeem_enabled: false,
  /** Support tickets: the page and the floating support button. */
  tickets_enabled: true,
  /**
   * Affiliate program master switch, set at Settings → Users → Affiliates
   * (or the Program settings tab of /admin/affiliates): invite links,
   * rewards and payouts (/settings/affiliates, /affiliates). Off
   * until the project runs one; while off, payments earn no rewards.
   */
  affiliates_enabled: false,
} as const;

export type UserFeature = keyof typeof USER_FEATURES;

export function isUserFeatureOn(
  configs: Record<string, string | undefined> | undefined,
  feature: UserFeature
): boolean {
  const value = configs?.[feature];
  return value ? value === 'true' : USER_FEATURES[feature];
}
