import { currentAttachmentTier } from '@/domain/attachments';
import { fmt } from '@/i18n/ui';
import { useAppSelector } from '@/redux/hooks';
import { useUi } from './useUi';

export function useAttachmentAllowance(context: 'receipt' | 'document') {
  const t = useUi();
  const isGuest = useAppSelector((s) => s.auth.isGuest);
  const { attachmentPolicy, proUntil } = useAppSelector((s) => s.vehicles);
  const { tier, limit } = currentAttachmentTier(attachmentPolicy, proUntil, isGuest);
  const plan = tier === 'homePlus' ? 'Home Plus' : tier === 'home' ? 'Home' : 'Free';
  const hint = fmt(context === 'receipt'
    ? limit === 1 ? t.receiptLimitSingle : t.receiptLimitMultiple
    : limit === 1 ? t.documentLimitSingle : t.documentLimitMultiple, { plan, count: limit });
  return { limit, hint };
}
