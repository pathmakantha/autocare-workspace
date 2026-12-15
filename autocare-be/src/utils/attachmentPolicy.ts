export const attachmentEntitlements = { proUntil: true, homePlusUntil: true } as const;

export function attachmentPolicy(user: { proUntil: Date | null; homePlusUntil: Date | null }, now = Date.now()) {
  if (user.homePlusUntil && user.homePlusUntil.getTime() > now) {
    return { tier: 'homePlus', limit: 5, until: user.homePlusUntil } as const;
  }
  if (user.proUntil && user.proUntil.getTime() > now) {
    return { tier: 'home', limit: 3, until: user.proUntil } as const;
  }
  return { tier: 'free', limit: 1, until: null } as const;
}
