import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { ExternalLink, Search } from 'lucide-react-native';
import { apiClient } from '@/api/client';
import { AppText } from '@/components/ui/AppText';
import { Badge, type Tone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { ErrorState } from '@/components/ui/Feedback';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { space } from '@/design/tokens';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useTheme } from '@/hooks/useTheme';
import { useUi } from '@/hooks/useUi';
import { useAdminCopy, type AdminCopy } from '@/i18n/admin';
import { fmt, type UiStrings } from '@/i18n/ui';
import { formatDate, formatMoney } from '@/utils/format';

// ---- Data ---------------------------------------------------------------------------------

export type Environment = 'live' | 'test';
export type Tier = 'free' | 'home' | 'homePlus';
export type Person = { id: string; name: string; email: string };
export type Page<T> = { items: T[]; total: number; page: number; pageSize: number; environment: Environment; canManage?: boolean };
export type SubscriptionRecord = {
  id: string; plan: string; period: 'month' | 'year'; currency: string; provider: 'dodo' | 'payhere'; test: boolean; state: string; renews: boolean;
  subscriptionId: string | null; paidUntil: string | null; nextBillingAt: string | null; cancelAtPeriodEnd: boolean; recurringAmount: number | null;
  syncedAt: string | null; createdAt: string; canSync: boolean; user: Person;
};
export type PaymentRecord = {
  id: string; providerPaymentId: string; subscriptionId: string | null; plan: string; period: 'month' | 'year'; provider: 'dodo' | 'payhere'; test: boolean;
  status: string; currency: string; amount: number; tax: number | null; refundStatus: string; refundedAmount: number | null; refundedAt: string | null;
  disputeStatus: string | null; failureCode: string | null; settlementCurrency: string | null; settlementAmount: number | null; feeAmount: number | null;
  netAmount: number | null; paidAt: string; user: Person | null;
};

type ApiError = { response?: { status?: number; data?: { code?: string; message?: string } } };

/** The server's code in the reader's language, else its own message. */
export function adminError(error: unknown, t: AdminCopy, fallback = t.actionFailed) {
  const data = (error as ApiError)?.response?.data;
  return codeText(data?.code, t) ?? data?.message ?? fallback;
}
export function codeText(code: string | null | undefined, t: AdminCopy) {
  if (!code) return null;
  return t.errors[code] ?? (code.startsWith('provider_') ? fmt(t.providerError, { code: code.slice('provider_'.length) }) : null);
}

/** Loads an admin endpoint, and again whenever a parameter or the refresh key changes. */
export function useAdminData<T>(path: string, params: Record<string, unknown> | undefined, refreshKey: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [revision, setRevision] = useState(0);
  const query = JSON.stringify(params ?? {});
  useEffect(() => {
    const controller = new AbortController();
    setData(null); setError(null);
    apiClient.get<T>(path, { params: JSON.parse(query), signal: controller.signal, timeout: 20000 })
      .then((response) => { if (!controller.signal.aborted) setData(response.data); })
      .catch((reason) => { if (!controller.signal.aborted) setError(reason); });
    return () => controller.abort();
  }, [path, query, refreshKey, revision]);
  const reload = useCallback(() => setRevision((n) => n + 1), []);
  return { data, error, reload };
}

// ---- Formatting ---------------------------------------------------------------------------

/** Provider amounts are in cents. Both plan currencies have two decimals. */
export function money(cents: number, currency: string | null) {
  return formatMoney(cents / 100, currency ?? '', cents % 100 ? 2 : 0).trim();
}
/** Dates in the admin panel are always Sri Lanka time, also when read from abroad. */
function colombo(iso: string) {
  return new Date(Date.parse(iso) + 330 * 60_000).toISOString();
}
export function day(iso: string | null | undefined, ui: UiStrings) {
  return iso ? formatDate(colombo(iso), ui) : '—';
}
export function dayTime(iso: string | null | undefined, ui: UiStrings) {
  return iso ? `${formatDate(colombo(iso), ui)}, ${colombo(iso).slice(11, 16)}` : '—';
}

export const STATE_TONES: Record<string, Tone> = { active: 'success', past_due: 'danger', paused: 'warning', cancelling: 'warning', ended: 'neutral', pending: 'info' };
export const PAYMENT_TONES: Record<string, Tone> = { succeeded: 'success', failed: 'danger', cancelled: 'neutral', processing: 'info', requires_action: 'warning' };

// ---- Layout -------------------------------------------------------------------------------

export const row = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space[3], flexWrap: 'wrap' as const };

export function Notice({ message, tone = 'textMuted' }: { message: string; tone?: 'textMuted' | 'dangerText' | 'successText' }) {
  return <AppText color={tone} variant="small" accessibilityLiveRegion="polite" accessibilityRole={tone === 'dangerText' ? 'alert' : undefined}>{message}</AppText>;
}

export function Stat({ label, value, hint, danger }: { label: string; value: string; hint?: string; danger?: boolean }) {
  const { isMobile } = useBreakpoint();
  return (
    <Card style={{ flexBasis: isMobile ? '46%' : '22%', flexGrow: 1 }} padding={space[4]}>
      <AppText variant="small" color="textMuted">{label}</AppText>
      <AppText variant={!/\d/.test(value) ? 'title' : value.length > 12 ? 'h2' : 'metric'} color={danger ? 'dangerText' : 'text'} style={{ marginTop: space[1] }}>{value}</AppText>
      {!!hint && <AppText variant="caption" color="textMuted" style={{ marginTop: space[1] }}>{hint}</AppText>}
    </Card>
  );
}
export function StatRow({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[3] }}>{children}</View>;
}

export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const t = useAdminCopy();
  const status = (error as ApiError)?.response?.status;
  return <ErrorState title={t.loadFailed} unavailable={status === 404} onRetry={onRetry} />;
}

export function Filter<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return (
    <View style={{ gap: space[2], maxWidth: '100%' }}>
      <AppText variant="label">{label}</AppText>
      <ChipGroup options={options} selected={[value]} onChange={([next]) => onChange(next)} accessibilityLabel={label} />
    </View>
  );
}

export function SearchBox({ label, hint, onSearch }: { label: string; hint: string; onSearch: (value: string) => void }) {
  const t = useAdminCopy();
  const [input, setInput] = useState('');
  const { isMobile } = useBreakpoint();
  const submit = () => onSearch(input.trim());
  return (
    <View>
      <TextField label={label} placeholder={hint} value={input} onChangeText={setInput} onSubmitEditing={submit} autoCapitalize="none" autoCorrect={false} returnKeyType="search" maxLength={100} />
      <Button label={t.search} icon={Search} size="md" fullWidth={isMobile} onPress={submit} />
    </View>
  );
}

/** Live and test records are never mixed. Until someone picks one, the server's own is shown. */
export function EnvironmentFilter({ value, onChange }: { value: Environment | undefined; onChange: (value: Environment) => void }) {
  const t = useAdminCopy();
  return (
    <View style={{ gap: space[2] }}>
      <Filter label={t.environment} value={value ?? 'live'} onChange={onChange} options={[{ value: 'live', label: t.live }, { value: 'test', label: t.test }]} />
      {value === 'test' && <Badge label={t.testNotice} tone="warning" />}
    </View>
  );
}

/** Page numbers to offer: the first, the last and those around the current one. 0 stands for a gap. */
function pageNumbers(page: number, pages: number) {
  const shown = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);
  return shown.flatMap((n, i) => (i && n - shown[i - 1] > 1 ? [0, n] : [n]));
}

export function Pager({ page, pageSize, total, onChange }: { page: number; pageSize: number; total: number; onChange: (page: number) => void }) {
  const t = useAdminCopy();
  const { isMobile } = useBreakpoint();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages === 1 && page === 1) return null;
  return (
    <View style={[row, { gap: space[2], justifyContent: isMobile ? 'space-between' : 'flex-end' }]}>
      <Button label={t.previous} variant="secondary" size="md" fullWidth={false} disabled={page <= 1} onPress={() => onChange(page - 1)} />
      {isMobile ? <AppText variant="small">{fmt(t.page, { page, pages })}</AppText> : pageNumbers(page, pages).map((n, i) => (n === 0
        ? <AppText key={`gap${i}`} color="textMuted">…</AppText>
        : <Button key={n} label={String(n)} variant={n === page ? 'primary' : 'secondary'} size="md" fullWidth={false}
          accessibilityLabel={fmt(t.page, { page: n, pages })} onPress={() => { if (n !== page) onChange(n); }} />))}
      <Button label={t.next} variant="secondary" size="md" fullWidth={false} disabled={page >= pages} onPress={() => onChange(page + 1)} />
    </View>
  );
}

export type Column<T> = { label: string; flex: number; right?: boolean; render: (item: T) => React.ReactNode };

/** Records as table rows, for wide screens. Phones show the same records as `Entry` cards. */
export function Table<T extends { id: string }>({ columns, items, onOpen, rowLabel }: {
  columns: Column<T>[]; items: T[]; onOpen: (item: T) => void; rowLabel: (item: T) => string;
}) {
  const { c } = useTheme();
  const line = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space[3], paddingHorizontal: space[4] };
  const cell = (column: Column<T>) => ({ flex: column.flex, minWidth: 0, alignItems: column.right ? 'flex-end' as const : 'flex-start' as const });
  return (
    <Card flat padding={0} style={{ overflow: 'hidden' }}>
      <View style={[line, { paddingVertical: space[3], backgroundColor: c.surfaceAlt }]}>
        {columns.map((column) => <View key={column.label} style={cell(column)}><AppText variant="caption" color="textMuted" weight="semibold">{column.label}</AppText></View>)}
      </View>
      {items.map((item) => (
        <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={rowLabel(item)} onPress={() => onOpen(item)}
          style={(state) => [line, { paddingVertical: space[3], borderTopWidth: 1, borderTopColor: c.border },
            (state.pressed || (state as { hovered?: boolean }).hovered) && { backgroundColor: c.accentSoft }]}>
          {columns.map((column) => <View key={column.label} style={cell(column)}>{column.render(item)}</View>)}
        </Pressable>
      ))}
    </Card>
  );
}
export function UserCell({ user }: { user: Person | null }) {
  const t = useAdminCopy();
  return <>
    <AppText variant="bodyStrong" numberOfLines={1}>{user?.name ?? t.deletedUser}</AppText>
    {!!user && <AppText variant="caption" color="textMuted" numberOfLines={1}>{user.email}</AppText>}
  </>;
}
export function Badges({ items }: { items: { label: string; tone?: Tone }[] }) {
  return <View style={[row, { gap: space[1] }]}>{items.map((badge) => <Badge key={badge.label} {...badge} />)}</View>;
}

/** One list entry: a main line, a second line, and badges with an amount on the right. */
export function Entry({ title, lines, badges, amount, onPress, children }: {
  title: string; lines: (string | null | undefined)[]; badges: { label: string; tone?: Tone }[]; amount?: string; onPress?: () => void; children?: React.ReactNode;
}) {
  const { isMobile } = useBreakpoint();
  const side = (
    <View style={[row, { gap: space[2] }, !isMobile && { justifyContent: 'flex-end', maxWidth: '50%' }]}>
      {badges.map((badge) => <Badge key={badge.label} {...badge} />)}
    </View>
  );
  return (
    <Card flat padding={space[4]} onPress={onPress} accessibilityLabel={onPress ? [title, amount, ...badges.map((b) => b.label)].filter(Boolean).join(', ') : undefined}>
      <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'center' }}>
        <View style={{ flex: 1, minWidth: 0, gap: space[1] }}>
          <AppText variant="bodyStrong" numberOfLines={2}>{title}</AppText>
          {lines.filter(Boolean).map((line) => <AppText key={line} variant="caption" color="textMuted">{line}</AppText>)}
        </View>
        {!isMobile && side}
        {!!amount && <AppText variant="bodyStrong" tabular align="right" style={isMobile ? undefined : { minWidth: 110 }}>{amount}</AppText>}
      </View>
      {isMobile && badges.length > 0 && <View style={{ marginTop: space[2] }}>{side}</View>}
      {children}
    </Card>
  );
}

export function Fact({ label, value, hint, selectable }: { label: string; value: string; hint?: string; selectable?: boolean }) {
  return (
    <View style={{ gap: 2 }}>
      <AppText variant="caption" color="textMuted">{label}</AppText>
      <AppText selectable={selectable}>{value}</AppText>
      {!!hint && <AppText variant="caption" color="textMuted">{hint}</AppText>}
    </View>
  );
}

/** Dodo documents no addresses for single records, so this opens the dashboard itself. */
export function DodoLink() {
  const t = useAdminCopy();
  return (
    <View style={{ gap: space[2] }}>
      <Notice message={t.dodoHint} />
      <Button label={t.openDodo} icon={ExternalLink} variant="secondary" size="md" onPress={() => { Linking.openURL('https://app.dodopayments.com').catch(() => undefined); }} />
    </View>
  );
}

/** Explains an action, asks for the reason kept in the audit log, and runs it only then. */
export function ReasonSheet({ title, body, action, run, onClose }: { title: string; body: string; action: string; run: (reason: string) => Promise<void>; onClose: () => void }) {
  const t = useAdminCopy();
  const ui = useUi();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async () => {
    setBusy(true); setError('');
    try { await run(reason.trim()); } catch (e) { setError(adminError(e, t)); setBusy(false); }
  };
  return (
    <Sheet visible onClose={() => { if (!busy) onClose(); }} title={title} footer={<View style={{ gap: space[2] }}>
      <Button label={action} loading={busy} disabled={reason.trim().length < 3} onPress={submit} />
      <Button label={ui.cancel} variant="secondary" disabled={busy} onPress={onClose} />
    </View>}>
      <View style={{ gap: space[3] }}>
        <AppText color="textMuted">{body}</AppText>
        <TextField label={t.reason} hint={t.reasonHint} value={reason} onChangeText={setReason} maxLength={500} multiline />
        {!!error && <Notice message={error} tone="dangerText" />}
      </View>
    </Sheet>
  );
}
