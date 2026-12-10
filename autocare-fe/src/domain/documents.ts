import { Car, FileCheck, FileText, IdCard, Leaf, Receipt, ShieldCheck, type LucideIcon } from 'lucide-react-native';
import type { UiStrings } from '@/i18n/ui';
import type { DocumentType, VehicleDocument } from '@/types/document';
import type { Tone } from '@/components/ui/Badge';
import { daysUntil, formatDate } from '@/utils/format';
import { toneForDays } from './renewals';

export const DOCUMENT_TYPES: DocumentType[] = ['INSURANCE', 'LICENSE', 'REGISTRATION', 'EMISSION', 'DRIVING_LICENCE', 'RECEIPT', 'OTHER'];

export function documentTypeLabel(type: DocumentType, t: UiStrings): string {
  return {
    INSURANCE: t.docInsurance,
    LICENSE: t.docLicence,
    REGISTRATION: t.docRegistration,
    EMISSION: t.docEmission,
    DRIVING_LICENCE: t.docDrivingLicence,
    RECEIPT: t.docReceipt,
    OTHER: t.docOther,
  }[type];
}

export const DOCUMENT_ICONS: Record<DocumentType, LucideIcon> = {
  INSURANCE: ShieldCheck,
  LICENSE: FileCheck,
  REGISTRATION: Car,
  EMISSION: Leaf,
  DRIVING_LICENCE: IdCard,
  RECEIPT: Receipt,
  OTHER: FileText,
};

/** Expiry line and badge for a document. */
export function documentStatus(d: VehicleDocument, t: UiStrings): { line: string; badge: { label: string; tone: Tone } | null } {
  const days = daysUntil(d.extractedExpiry);
  if (days === null) return { line: t.noExpiry, badge: null };
  const date = formatDate(d.extractedExpiry, t, { year: true });
  if (days < 0) return { line: `${t.expiredOn.replace('{date}', date)}`, badge: { label: t.expired, tone: 'danger' } };
  const tone = toneForDays(days);
  return {
    line: t.expiresOn.replace('{date}', date),
    badge: { label: tone === 'warning' ? t.dueSoon : t.valid, tone: tone === 'warning' ? 'warning' : 'success' },
  };
}
