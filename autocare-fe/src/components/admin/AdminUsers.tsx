import React, { useCallback, useEffect, useState } from 'react';
import { Switch, View } from 'react-native';
import { ChevronRight, UserRound } from 'lucide-react-native';
import { apiClient } from '@/api/client';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DateField } from '@/components/ui/DateField';
import { ListSkeleton } from '@/components/ui/Feedback';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';
import { useTheme } from '@/hooks/useTheme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useUi } from '@/hooks/useUi';
import { radius, space } from '@/design/tokens';
import { useAdminCopy } from '@/i18n/admin';
import { fmt } from '@/i18n/ui';
import { AuditEntry, type AuditRecord } from './AdminAudit';
import { PaymentEntry } from './AdminPayments';
import { SubscriptionEntry } from './AdminSubscriptions';
import {
  adminError, day, Fact, Filter, LoadError, Notice, Pager, row, SearchBox, Stat, StatRow, useAdminData, type PaymentRecord, type SubscriptionRecord, type Tier,
} from './shared';

type User = {
  id: string; name: string; email: string; phone: string | null; createdAt: string; updatedAt: string;
  suspendedAt: string | null; plan: Tier; expiresAt: string | null; vehicleCount: number;
  vehicleLimit: number; limitOverride: number | null; complimentary: boolean; billingPeriod: string | null;
  billingProtected: boolean; isAdmin: boolean;
};
type UsersPage = { users: User[]; total: number; page: number; pageSize: number; canManage: boolean; counts: { all: number; active: number; suspended: number; paid: number } };
type Detail = {
  user: User; canManage: boolean; vehicles: { id: string; name: string; registrationNumber: string; brand: string; model: string }[];
  subscriptions: SubscriptionRecord[]; payments: PaymentRecord[]; history: AuditRecord[];
};
const colomboDay = (value: Date) => new Date(value.getTime() + 330 * 60_000).toISOString().slice(0, 10);
const futureDate = (days: number) => colomboDay(new Date(Date.now() + days * 86400000));
function expiryIso(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(value + 'T23:59:59+05:30');
  return Number.isFinite(parsed.getTime()) && colomboDay(parsed) === value ? parsed.toISOString() : null;
}

export function AdminUsers({ refreshKey, onOpenUser }: { refreshKey: number; onOpenUser: (id: string) => void }) {
  const t = useAdminCopy();
  const { c } = useTheme();
  const { isDesktop } = useBreakpoint();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'all' | 'active' | 'suspended'>('all');
  const [plan, setPlan] = useState<'all' | Tier>('all');
  const [subscription, setSubscription] = useState<keyof typeof t.subFilter>('all');
  const [since, setSince] = useState<'all' | '7' | '30' | '90'>('all');
  const [page, setPage] = useState(1);
  const { data, error, reload } = useAdminData<UsersPage>('/admin/users', { search, status, plan, subscription, since, page }, refreshKey);
  const first = <T,>(set: (value: T) => void) => (value: T) => { setPage(1); set(value); };
  const planBadge = (u: User) => <Badge label={t.plans[u.plan]} tone={u.plan === 'free' ? 'neutral' : 'info'} />;
  const statusBadge = (u: User) => <Badge label={u.suspendedAt ? t.suspended : t.active} tone={u.suspendedAt ? 'danger' : 'success'} />;
  return <View style={{ gap: space[4] }}>
    {data && <StatRow>
      <Stat label={t.totalUsers} value={String(data.counts.all)} />
      <Stat label={t.activeAccounts} value={String(data.counts.active)} />
      <Stat label={t.suspended} value={String(data.counts.suspended)} />
      <Stat label={t.paidTier} value={String(data.counts.paid)} />
    </StatRow>}
    <Card flat style={{ gap: space[4] }}>
      <SearchBox label={t.searchUsers} hint={t.searchUsersHint} onSearch={first(setSearch)} />
      <Filter label={t.subscription} value={subscription} onChange={first(setSubscription)}
        options={(Object.keys(t.subFilter) as (keyof typeof t.subFilter)[]).map((value) => ({ value, label: t.subFilter[value] }))} />
      <View style={[row, { gap: space[5], alignItems: 'flex-start' }]}>
        <Filter label={t.plan} value={plan} onChange={first(setPlan)} options={[{ value: 'all', label: t.allPlans }, ...(['free', 'home', 'homePlus'] as const).map((value) => ({ value, label: t.plans[value] }))]} />
        <Filter label={t.accountStatus} value={status} onChange={first(setStatus)} options={[{ value: 'all', label: t.all }, { value: 'active', label: t.active }, { value: 'suspended', label: t.suspended }]} />
        <Filter label={t.registered} value={since} onChange={first(setSince)} options={[{ value: 'all', label: t.anyTime }, ...(['7', '30', '90'] as const).map((value) => ({ value, label: fmt(t.days, { n: value }) }))]} />
      </View>
    </Card>
    {error ? <LoadError error={error} onRetry={reload} /> : !data ? <ListSkeleton rows={5} /> : <>
      <View style={[row, { justifyContent: 'space-between' }]}><AppText variant="label">{fmt(t.results, { n: data.total })}</AppText>{!data.canManage && <Badge label={t.readOnly} />}</View>
      {data.users.length === 0 && <Card><Notice message={t.noUsers} /></Card>}
      {isDesktop && data.users.length > 0 && <View style={[row, { paddingHorizontal: space[4] }]}>
        <AppText variant="caption" color="textMuted" style={{ flex: 2, marginLeft: 40 + space[3] }}>{t.user}</AppText>
        {[t.plan, t.vehicles, t.status].map((label) => <AppText key={label} variant="caption" color="textMuted" style={{ flex: 1 }}>{label}</AppText>)}
        <View style={{ width: 20 }} />
      </View>}
      <View style={{ gap: space[2] }}>{data.users.map((u) => <Card key={u.id} flat padding={space[4]} onPress={() => onOpenUser(u.id)} accessibilityLabel={fmt(t.manage, { name: u.name })}>
        <View style={[row, { flexWrap: 'nowrap' }]}>
          <View style={{ width: 40, height: 40, borderRadius: radius.pill, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
            <UserRound size={20} color={c.accent} />
          </View>
          <View style={{ flex: 2, minWidth: 0 }}>
            <AppText variant="bodyStrong" numberOfLines={2}>{u.name}</AppText>
            <AppText variant="caption" color="textMuted" numberOfLines={1}>{u.email}</AppText>
            {!isDesktop && <View style={[row, { marginTop: space[2], gap: space[2] }]}>
              {planBadge(u)}{statusBadge(u)}
              <AppText variant="small" color={u.vehicleCount > u.vehicleLimit ? 'dangerText' : 'textMuted'}>{fmt(t.vehicleCount, { n: u.vehicleCount, limit: u.vehicleLimit })}</AppText>
            </View>}
          </View>
          {isDesktop && <>
            <View style={{ flex: 1 }}>{planBadge(u)}</View>
            <AppText style={{ flex: 1 }} color={u.vehicleCount > u.vehicleLimit ? 'dangerText' : 'textMuted'}>{u.vehicleCount} / {u.vehicleLimit}</AppText>
            <View style={{ flex: 1 }}>{statusBadge(u)}</View>
          </>}
          <ChevronRight size={20} color={c.textMuted} />
        </View>
      </Card>)}</View>
      <Pager page={page} pageSize={data.pageSize} total={data.total} onChange={setPage} />
    </>}
  </View>;
}

type Mode = 'details' | 'plan' | 'confirm' | 'status' | 'reset';

export function AdminUserSheet({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const t = useAdminCopy();
  const ui = useUi();
  const toast = useToast();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [mode, setMode] = useState<Mode>('details');
  const [loadError, setLoadError] = useState<unknown>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [tier, setTier] = useState<Tier>('free');
  const [term, setTerm] = useState<'monthly' | 'yearly' | 'custom'>('monthly');
  const [expiry, setExpiry] = useState(futureDate(30));
  const [limit, setLimit] = useState('');
  const [why, setWhy] = useState('');
  const [notify, setNotify] = useState(true);
  const load = useCallback(async () => {
    setLoadError(null);
    try { setDetail((await apiClient.get<Detail>(`/admin/users/${id}`)).data); } catch (e) { setLoadError(e); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);
  const u = detail?.user;
  const canManage = !!detail?.canManage;
  const begin = (next: Mode, to?: Tier) => {
    if (!u) return;
    setWhy(''); setError(''); setMode(next);
    setTier(to ?? u.plan); setLimit(to || u.limitOverride === null ? '' : String(u.limitOverride));
    setExpiry(u.expiresAt && Date.parse(u.expiresAt) > Date.now() ? colomboDay(new Date(u.expiresAt)) : futureDate(30));
    setTerm(u.billingPeriod === 'yearly' || u.billingPeriod === 'custom' ? u.billingPeriod : 'monthly');
  };
  const expiryValue = expiryIso(expiry);
  const validExpiry = tier === 'free' || (!!expiryValue && Date.parse(expiryValue) > Date.now());
  const validLimit = !limit.trim() || (/^\d+$/.test(limit) && Number(limit) >= 1 && Number(limit) <= 100);
  const ready = why.trim().length >= 3 && (mode !== 'plan' || (validExpiry && validLimit));
  const save = async () => {
    if (!u || !canManage || busy || !ready) return;
    setBusy(true); setError('');
    try {
      const reason = why.trim();
      if (mode === 'confirm') {
        const { data } = await apiClient.patch<{ notified: boolean }>(`/admin/users/${id}/plan`, {
          plan: tier, billingPeriod: tier === 'free' ? null : term, expiresAt: tier === 'free' ? null : expiryValue,
          limitOverride: limit.trim() ? Number(limit) : null, reason, notify, expectedUpdatedAt: u.updatedAt,
        });
        toast(notify && !data.notified ? t.planSavedNoEmail : t.planSaved, notify && !data.notified ? 'info' : 'success');
      } else if (mode === 'status') {
        await apiClient.patch(`/admin/users/${id}/status`, { suspended: !u.suspendedAt, reason, expectedUpdatedAt: u.updatedAt });
        toast(u.suspendedAt ? t.reactivatedDone : t.suspendedDone);
      } else if (mode === 'reset') {
        await apiClient.post(`/admin/users/${id}/password-reset`, { reason });
        toast(t.resetDone);
      }
      setMode('details'); onChanged();
      await load();
    } catch (e) { setError(adminError(e, t)); }
    finally { setBusy(false); }
  };
  const primary = {
    details: null,
    plan: { label: t.review, press: () => setMode('confirm') },
    confirm: { label: t.savePlan, press: save },
    status: { label: u?.suspendedAt ? t.reactivate : t.suspend, press: save },
    reset: { label: t.sendReset, press: save },
  }[mode];
  return <Sheet visible onClose={() => { if (!busy) onClose(); }} title={u?.name ?? t.userDetails} subtitle={u?.email} width={640}
    footer={primary && <View style={{ gap: space[2] }}>
      <Button label={primary.label} variant={mode === 'status' && !u?.suspendedAt ? 'danger' : 'primary'} loading={busy} disabled={!ready} onPress={primary.press} />
      <Button label={mode === 'confirm' ? t.back : ui.cancel} variant="secondary" disabled={busy} onPress={() => { setError(''); setMode(mode === 'confirm' ? 'plan' : 'details'); }} />
    </View>}>
    <View style={{ gap: space[3] }}>
      {!!error && <Notice message={error} tone="dangerText" />}
      {!u || !detail ? (loadError ? <LoadError error={loadError} onRetry={load} /> : <ListSkeleton rows={3} />) : mode === 'details' ? <>
        <View style={row}>
          <Badge label={t.planName[u.plan]} tone="info" />
          <Badge label={u.suspendedAt ? t.suspended : t.active} tone={u.suspendedAt ? 'danger' : 'success'} />
          {u.complimentary && <Badge label={t.complimentary} />}
        </View>
        <Card flat style={{ gap: space[3] }}>
          <Fact label={t.phone} value={u.phone || '—'} />
          <Fact label={t.registered} value={day(u.createdAt, ui)} />
          <Fact label={t.accessUntil} value={u.plan === 'free' ? t.noExpiry : day(u.expiresAt, ui)} />
          <Fact label={t.vehicles} value={fmt(t.vehicleCount, { n: u.vehicleCount, limit: u.vehicleLimit })} hint={u.vehicleCount > u.vehicleLimit ? t.limitExceeded : undefined} />
        </Card>
        {u.billingProtected && <Notice message={t.billingLocked} />}
        {canManage && <View style={{ gap: space[2] }}>
          <Button label={t.changePlan} disabled={u.billingProtected} onPress={() => begin('plan')} />
          {u.complimentary && <Button label={t.revoke} variant="dangerGhost" disabled={u.billingProtected} onPress={() => begin('plan', 'free')} />}
          <Button label={t.sendReset} disabled={u.isAdmin || !!u.suspendedAt} variant="secondary" onPress={() => begin('reset')} />
          <Button label={u.suspendedAt ? t.reactivate : t.suspend} disabled={u.isAdmin} variant={u.suspendedAt ? 'secondary' : 'dangerGhost'} onPress={() => begin('status')} />
        </View>}
        <AppText variant="title">{t.tabs.subscriptions}</AppText>
        {detail.subscriptions.length === 0 ? <Notice message={t.noSubscriptions} /> : detail.subscriptions.map((s) => <SubscriptionEntry key={s.id} item={s} hideUser />)}
        <AppText variant="title">{t.tabs.payments}</AppText>
        {detail.payments.length === 0 ? <Notice message={t.noPayments} /> : detail.payments.map((p) => <PaymentEntry key={p.id} item={p} hideUser />)}
        <AppText variant="title">{t.vehicles} ({u.vehicleCount})</AppText>
        {detail.vehicles.length === 0 ? <Notice message={t.noVehicles} /> : detail.vehicles.map((v) => <Card flat key={v.id} padding={space[3]}><AppText variant="bodyStrong">{v.name}</AppText><AppText variant="caption" color="textMuted">{v.brand} {v.model} · {v.registrationNumber}</AppText></Card>)}
        <AppText variant="title">{t.auditSection}</AppText>
        {detail.history.length === 0 ? <Notice message={t.noAudit} /> : detail.history.map((h) => <AuditEntry key={h.id} item={h} />)}
      </> : mode === 'confirm' ? <Card flat style={{ gap: space[3] }}>
        <AppText variant="title">{t.confirmPlan}</AppText>
        <AppText>{fmt(t.confirmPlanBody, { name: u.name, from: t.planName[u.plan], to: t.planName[tier] })}</AppText>
        {tier !== 'free' && <AppText>{fmt(t.confirmUntil, { date: day(expiryValue, ui) })} {t.noCharge}</AppText>}
        {!!limit.trim() && <Fact label={t.customLimit} value={limit} />}
        <AppText>{notify ? fmt(t.confirmEmail, { email: u.email }) : t.confirmNoEmail}</AppText>
        <Fact label={t.reason} value={why.trim()} hint={t.reasonHint} />
        <Notice message={t.dataKept} />
      </Card> : <>
        {mode === 'plan' && <>
          <Notice message={fmt(t.current, { plan: t.planName[u.plan], n: u.vehicleCount })} />
          <SegmentedControl segments={(['free', 'home', 'homePlus'] as const).map((value) => ({ value, label: t.plans[value] }))} value={tier} onChange={setTier} accessibilityLabel={t.plan} />
          {tier !== 'free' && <>
            <Notice message={t.noCharge} />
            <SegmentedControl segments={(['monthly', 'yearly', 'custom'] as const).map((value) => ({ value, label: t.terms[value] }))} value={term} onChange={(v) => { setTerm(v); if (v !== 'custom') setExpiry(futureDate(v === 'monthly' ? 30 : 365)); }} />
            <DateField label={t.expires} value={expiry} onChange={setExpiry} min={futureDate(0)} error={!validExpiry ? t.expiresError : undefined} />
          </>}
          <TextField label={t.customLimit} value={limit} onChangeText={setLimit} keyboardType="number-pad" placeholder={t.planDefault} error={!validLimit ? t.limitError : undefined} />
          <Notice message={t.dataKept} />
          <View style={[row, { justifyContent: 'space-between' }]}><AppText>{t.notify}</AppText><Switch accessibilityLabel={t.notify} value={notify} onValueChange={setNotify} /></View>
        </>}
        {mode === 'status' && <Notice message={u.suspendedAt ? t.reactivateBody : t.suspendBody} />}
        {mode === 'reset' && <Notice message={t.resetBody} />}
        <TextField label={t.reason} hint={t.reasonHint} value={why} onChangeText={setWhy} maxLength={500} multiline />
      </>}
    </View>
  </Sheet>;
}
