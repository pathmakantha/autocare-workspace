export type AttachmentPolicy = {
  tier: 'free' | 'home' | 'homePlus';
  limit: 1 | 3 | 5;
  until: string | null;
};

export function currentAttachmentTier(
  policy: AttachmentPolicy | null,
  proUntil: string | null,
  isGuest: boolean,
  now = Date.now()
) {
  if (isGuest) return { tier: 'free', limit: 1 } as const;
  if (policy?.tier === 'homePlus' && policy.until && Date.parse(policy.until) > now) {
    return { tier: 'homePlus', limit: 5 } as const;
  }
  if (proUntil && Date.parse(proUntil) > now) return { tier: 'home', limit: 3 } as const;
  return { tier: 'free', limit: 1 } as const;
}
