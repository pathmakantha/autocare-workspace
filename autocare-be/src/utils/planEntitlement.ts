export const DEFAULT_PLAN_LIMITS = { free: 1, home: 3, homePlus: 10 } as const;
export type PlanTier = keyof typeof DEFAULT_PLAN_LIMITS;
export type PlanLimits = Record<PlanTier, number>;

export function hasPro(until: Date | null | undefined, now = Date.now()) {
  return Boolean(until && until.getTime() > now);
}

export function entitlement(user: {
  proUntil: Date | null;
  homePlusUntil: Date | null;
  manualPlanUntil: Date | null;
  vehicleLimitOverride: number | null;
}, limits: PlanLimits = DEFAULT_PLAN_LIMITS, now = Date.now()) {
  const pro = hasPro(user.proUntil, now);
  const tier: PlanTier = !pro ? 'free' : hasPro(user.homePlusUntil, now) ? 'homePlus' : 'home';
  // Paid overrides expire along with the grant; a Free override deliberately has no expiry.
  const activeOverride = user.vehicleLimitOverride !== null &&
    (user.manualPlanUntil === null ? tier === 'free' : hasPro(user.manualPlanUntil, now) && pro);
  return { pro, tier, limit: activeOverride ? user.vehicleLimitOverride! : limits[tier] };
}

export function unlockedVehicleIds(ids: string[], primaryId: string | undefined, pro: boolean, limit: number) {
  if (pro) return ids; // preserve existing paid vehicles even if a limit is reduced
  return [primaryId, ...ids.filter((id) => id !== primaryId)].filter((id): id is string => Boolean(id)).slice(0, limit);
}
