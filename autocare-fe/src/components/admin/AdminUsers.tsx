import React, { useCallback, useEffect, useState } from 'react';
import { Switch, View } from 'react-native';
import { Search, ChevronRight, UserRound } from 'lucide-react-native';
import { apiClient } from '@/api/client';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextField } from '@/components/ui/TextField';
import { Sheet } from '@/components/ui/Sheet';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ListSkeleton } from '@/components/ui/Feedback';
import { useTheme } from '@/hooks/useTheme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { radius, space } from '@/design/tokens';
import { errorMessage } from '@/data/useDataActions';

type Tier = 'free' | 'home' | 'homePlus';
const names: Record<Tier, string> = { free: 'Free', home: 'RiyaLog Home', homePlus: 'RiyaLog Home Plus' };
const options = [{ value: 'free' as const, label: 'Free' }, { value: 'home' as const, label: 'Home' }, { value: 'homePlus' as const, label: 'Home Plus' }];
type User = {
  id: string; name: string; email: string; phone: string | null; createdAt: string; updatedAt: string;
  suspendedAt: string | null; plan: Tier; expiresAt: string | null; vehicleCount: number;
  vehicleLimit: number; limitOverride: number | null; complimentary: boolean; billingPeriod: string | null;
  billingProtected: boolean; isAdmin: boolean;
};
type UsersPage = { users: User[]; total: number; page: number; pageSize: number; canManage: boolean; counts: { all: number; active: number; suspended: number; paid: number } };
type Detail = { user: User; vehicles: { id: string; name: string; registrationNumber: string; brand: string; model: string }[];
  billing: { id: string; status: string; mode: string; plan: string; period: string; paidUntil: string | null; createdAt: string }[];
  history: { id: string; action: string; actorId: string; reason: string; createdAt: string; before: { plan?: Tier; vehicleLimit?: number }; after: { plan?: Tier; vehicleLimit?: number } }[];
};
const dateLabel = (value: string | null) => value ? new Date(value).toLocaleDateString() : '—';
const colomboDay = (value: Date) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(value);
const futureDate = (days: number) => colomboDay(new Date(Date.now() + days * 86400000));
function expiryIso(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(value + 'T23:59:59+05:30');
  return Number.isFinite(parsed.getTime()) && colomboDay(parsed) === value ? parsed.toISOString() : null;
}
const row = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space[3], flexWrap: 'wrap' as const };
function Notice({ message, danger = false }: { message: string; danger?: boolean }) {
  return <AppText color={danger ? 'dangerText' : 'textMuted'} variant="small" accessibilityLiveRegion="polite">{message}</AppText>;
}

export function AdminUsers({ refreshKey }: { refreshKey: number }) {
  const { c } = useTheme();
  const { isDesktop } = useBreakpoint();
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'all' | 'active' | 'suspended'>('all');
  const [plan, setPlan] = useState<'all' | Tier>('all');
  const [since, setSince] = useState<'all' | '7' | '30' | '90'>('all');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<UsersPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setData(null);
    apiClient.get<UsersPage>('/admin/users', { params: { search, status, plan, since, page }, signal: controller.signal })
      .then(({ data: result }) => { if (!controller.signal.aborted) setData(result); })
      .catch((e) => { if (!controller.signal.aborted) setError(errorMessage(e, 'Could not load users')); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [search, status, plan, since, page, refreshKey, revision]);
  return <View style={{ gap: space[4] }}>
    <AppText variant="h2">User management</AppText>
    {data && <View style={row}>{Object.entries(data.counts).map(([key, value]) =>
      <Card key={key} flat style={{ flexBasis: isDesktop ? '23%' : '44%', flexGrow: 1 }}>
        <AppText variant="caption" color="textMuted">{({ all: 'Total users', active: 'Active accounts', suspended: 'Suspended', paid: 'Paid-tier access' })[key as keyof UsersPage['counts']]}</AppText>
        <AppText variant="metric">{value.toLocaleString()}</AppText>
      </Card>)}</View>}
    <Card flat style={{ gap: space[3] }}>
      <TextField label="Search users" placeholder="Name, email or phone" value={input} onChangeText={setInput} onSubmitEditing={() => { setPage(1); setSearch(input.trim()); }} autoCapitalize="none" returnKeyType="search" />
      <Button label="Search" icon={Search} size="md" onPress={() => { setPage(1); setSearch(input.trim()); }} />
      <AppText variant="label">Account status</AppText>
      <SegmentedControl segments={[{ value: 'all', label: 'All' }, { value: 'active', label: 'Active' }, { value: 'suspended', label: 'Suspended' }]} value={status} onChange={(v) => { setPage(1); setStatus(v); }} />
      <AppText variant="label">Plan</AppText>
      <View style={row}>{([{ value: 'all' as const, label: 'All plans' }, ...options]).map((x) =>
        <Button key={x.value} label={x.label} size="md" variant={plan === x.value ? 'primary' : 'secondary'} fullWidth={false} onPress={() => { setPage(1); setPlan(x.value); }} />)}</View>
      <AppText variant="label">Registered</AppText>
      <SegmentedControl segments={[{ value: 'all', label: 'Any time' }, { value: '7', label: '7d' }, { value: '30', label: '30d' }, { value: '90', label: '90d' }]} value={since} onChange={(v) => { setPage(1); setSince(v); }} />
    </Card>
    {loading ? <ListSkeleton rows={5} /> : error ? <Card><Notice danger message={error} /><Button label="Retry" onPress={() => setRevision((n) => n + 1)} /></Card> : data && <>
      <View style={[row, { justifyContent: 'space-between' }]}><AppText variant="label">{data.total} matching users</AppText>{!data.canManage && <Badge label="Read only" />}</View>
      {data.users.length === 0 && <Card><Notice message="No users match these filters." /></Card>}
      {isDesktop && data.users.length > 0 && <View style={[row, { paddingHorizontal: space[4] }]}>
        <AppText variant="caption" color="textMuted" style={{ flex: 2 }}>User</AppText>
        <AppText variant="caption" color="textMuted" style={{ flex: 1 }}>Plan</AppText>
        <AppText variant="caption" color="textMuted" style={{ flex: 1 }}>Vehicles</AppText>
        <AppText variant="caption" color="textMuted" style={{ flex: 1 }}>Status</AppText>
        <View style={{ width: 20 }} />
      </View>}
      <View style={{ gap: space[2] }}>{data.users.map((u) => <Card key={u.id} flat padding={space[4]} onPress={() => setSelected(u.id)} accessibilityLabel={`Manage ${u.name}`}>
        <View style={[row, { flexWrap: 'nowrap' }]}>
          <View style={{ width: 40, height: 40, borderRadius: radius.pill, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
            <UserRound size={20} color={c.accent} />
          </View>
          <View style={{ flex: 2, minWidth: 0 }}>
            <AppText variant="bodyStrong" numberOfLines={2}>{u.name}</AppText>
            <AppText variant="caption" color="textMuted" numberOfLines={1}>{u.email}</AppText>
            {!isDesktop && <View style={[row, { marginTop: space[2] }]}>
              <Badge label={names[u.plan]} tone={u.plan === 'free' ? 'neutral' : 'info'} />
              <Badge label={u.suspendedAt ? 'Suspended' : 'Active'} tone={u.suspendedAt ? 'danger' : 'success'} />
              <AppText variant="small" color={u.vehicleCount > u.vehicleLimit ? 'dangerText' : 'textMuted'}>{u.vehicleCount}/{u.vehicleLimit} vehicles</AppText>
            </View>}
          </View>
          {isDesktop && <>
            <View style={{ flex: 1 }}><Badge label={names[u.plan]} tone={u.plan === 'free' ? 'neutral' : 'info'} /></View>
            <AppText style={{ flex: 1 }} color={u.vehicleCount > u.vehicleLimit ? 'dangerText' : 'textMuted'}>{u.vehicleCount} / {u.vehicleLimit}</AppText>
            <View style={{ flex: 1 }}><Badge label={u.suspendedAt ? 'Suspended' : 'Active'} tone={u.suspendedAt ? 'danger' : 'success'} /></View>
          </>}
          <ChevronRight size={20} color={c.textMuted} />
        </View>
      </Card>)}</View>
      <View style={[row, { justifyContent: 'space-between' }]}>
        <Button label="Previous" variant="secondary" size="md" fullWidth={false} disabled={page <= 1} onPress={() => setPage((p) => p - 1)} />
        <AppText variant="small">Page {page} / {Math.max(1, Math.ceil(data.total / data.pageSize))}</AppText>
        <Button label="Next" variant="secondary" size="md" fullWidth={false} disabled={page * data.pageSize >= data.total} onPress={() => setPage((p) => p + 1)} />
      </View>
    </>}
    {selected && <UserDetail id={selected} canManage={!!data?.canManage} onClose={() => setSelected(null)} onChanged={() => setRevision((x) => x + 1)} />}
  </View>;
}

function UserDetail({ id, canManage, onClose, onChanged }: { id: string; canManage: boolean; onClose: () => void; onChanged: () => void }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [mode, setMode] = useState<'details' | 'plan' | 'status' | 'reset'>('details');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [tier, setTier] = useState<Tier>('free');
  const [term, setTerm] = useState<'monthly' | 'yearly' | 'custom'>('monthly');
  const [expiry, setExpiry] = useState(futureDate(30));
  const [limit, setLimit] = useState('');
  const [why, setWhy] = useState('');
  const [notify, setNotify] = useState(true);
  const load = useCallback(async () => {
    const { data } = await apiClient.get<Detail>(`/admin/users/${id}`);
    setDetail(data);
  }, [id]);
  useEffect(() => { load().catch((e) => setError(errorMessage(e, 'Could not load user'))); }, [load]);
  const u = detail?.user;
  const begin = (next: typeof mode) => {
    if (!u) return;
    setWhy(''); setError(''); setNotice(''); setMode(next);
    setTier(u.plan); setLimit(u.limitOverride === null ? '' : String(u.limitOverride));
    setExpiry(u.expiresAt && Date.parse(u.expiresAt) > Date.now() ? colomboDay(new Date(u.expiresAt)) : futureDate(30));
    setTerm(u.billingPeriod === 'yearly' || u.billingPeriod === 'custom' ? u.billingPeriod : 'monthly');
  };
  const expiryValue = expiryIso(expiry);
  const validExpiry = tier === 'free' || (!!expiryValue && Date.parse(expiryValue) > Date.now());
  const validLimit = !limit.trim() || (/^\d+$/.test(limit) && Number(limit) >= 1 && Number(limit) <= 100);
  const save = async () => {
    if (!u || !canManage || busy || why.trim().length < 3) return;
    if (mode === 'plan' && (!validExpiry || !validLimit)) return;
    setBusy(true); setError('');
    try {
      if (mode === 'plan') {
        const { data } = await apiClient.patch<{ notified: boolean }>(`/admin/users/${id}/plan`, {
          plan: tier, billingPeriod: tier === 'free' ? null : term, expiresAt: tier === 'free' ? null : expiryValue,
          limitOverride: limit.trim() ? Number(limit) : null, reason: why.trim(), notify, expectedUpdatedAt: u.updatedAt,
        });
        setNotice(notify && !data.notified ? 'Plan saved. Email delivery was unsuccessful.' : 'Plan updated.');
      } else if (mode === 'status') {
        await apiClient.patch(`/admin/users/${id}/status`, { suspended: !u.suspendedAt, reason: why.trim(), expectedUpdatedAt: u.updatedAt });
        setNotice(u.suspendedAt ? 'Account reactivated.' : 'Account suspended; sessions revoked.');
      } else if (mode === 'reset') {
        await apiClient.post(`/admin/users/${id}/password-reset`, { reason: why.trim() });
        setNotice('Password reset code emailed.');
      }
      setMode('details'); onChanged();
      await load();
    } catch (e) { setError(errorMessage(e, 'Could not complete action')); }
    finally { setBusy(false); }
  };
  return <Sheet visible onClose={() => { if (!busy) onClose(); }} title={u?.name ?? 'User details'} subtitle={u?.email} width={640}
    footer={mode === 'details' ? undefined : <View style={{ gap: space[2] }}>
      <Button label={mode === 'plan' ? 'Save plan' : mode === 'reset' ? 'Send reset email' : u?.suspendedAt ? 'Reactivate account' : 'Suspend account'} variant={mode === 'status' && !u?.suspendedAt ? 'danger' : 'primary'} loading={busy} disabled={why.trim().length < 3 || (mode === 'plan' && (!validExpiry || !validLimit))} onPress={save} />
      <Button label="Cancel" variant="secondary" disabled={busy} onPress={() => setMode('details')} />
    </View>}>
    <View style={{ gap: space[3] }}>
      {!!error && <Notice danger message={error} />}
      {!!notice && <Notice message={notice} />}
      {!u || !detail ? (error ? <Button label="Retry" onPress={() => load().catch((e) => setError(errorMessage(e, 'Could not load user')))} /> : <ListSkeleton rows={3} />) : mode === 'details' ? <>
        <View style={row}><Badge label={names[u.plan]} tone="info" /><Badge label={u.suspendedAt ? 'Suspended' : 'Active'} tone={u.suspendedAt ? 'danger' : 'success'} />{u.complimentary && <Badge label="Complimentary" />}</View>
        <Card flat style={{ gap: space[2] }}>
          <AppText variant="label">Account</AppText>
          <AppText>Phone: {u.phone || '—'}</AppText>
          <AppText>Registered: {dateLabel(u.createdAt)}</AppText>
          <AppText>Access expires: {dateLabel(u.expiresAt)}</AppText>
          <AppText color={u.vehicleCount > u.vehicleLimit ? 'dangerText' : 'text'}>{u.vehicleCount} / {u.vehicleLimit} vehicles{u.vehicleCount > u.vehicleLimit ? ' · Limit exceeded' : ''}</AppText>
          {u.billingProtected && <Notice message="Active or unfinished billing / paid coverage. Manual plan changes are locked." />}
        </Card>
        {canManage && <View style={{ gap: space[2] }}>
          <Button label="Change plan" disabled={u.billingProtected} onPress={() => begin('plan')} />
          <Button label={u.suspendedAt ? 'Reactivate account' : 'Suspend account'} disabled={u.isAdmin} variant={u.suspendedAt ? 'secondary' : 'dangerGhost'} onPress={() => begin('status')} />
          <Button label="Send password reset email" disabled={u.isAdmin || !!u.suspendedAt} variant="secondary" onPress={() => begin('reset')} />
        </View>}
        <AppText variant="title">Vehicles ({u.vehicleCount})</AppText>
        {detail.vehicles.length === 0 ? <Notice message="No vehicles registered." /> : detail.vehicles.map((v) => <Card flat key={v.id} padding={space[3]}><AppText variant="bodyStrong">{v.name}</AppText><AppText variant="caption" color="textMuted">{v.brand} {v.model} · {v.registrationNumber}</AppText></Card>)}
        <AppText variant="title">Billing history</AppText>
        {detail.billing.length === 0 ? <Notice message="No billing records." /> : detail.billing.map((b) => <Card flat key={b.id} padding={space[3]}><View style={row}><Badge label={b.status} /><AppText>{b.mode} · {b.plan === 'homePlus' ? 'Home Plus' : 'Home'} / {b.period} · {dateLabel(b.createdAt)}</AppText></View><Notice message={`Paid until: ${dateLabel(b.paidUntil)}`} /></Card>)}
        <AppText variant="title">Audit history</AppText>
        {detail.history.length === 0 ? <Notice message="No admin actions recorded." /> : detail.history.map((h) => <Card flat key={h.id} padding={space[3]} style={{ gap: space[1] }}>
          <AppText variant="label">{h.action.replace(/_/g, ' ')}</AppText>
          {h.before.plan && h.after.plan && <AppText variant="small">{names[h.before.plan]} → {names[h.after.plan]} · {h.before.vehicleLimit} → {h.after.vehicleLimit} vehicles</AppText>}
          <Notice message={h.reason} /><Notice message={`${new Date(h.createdAt).toLocaleString()} · Admin ${h.actorId}`} />
        </Card>)}
      </> : <>
        {mode === 'plan' && <>
          <AppText variant="title">Change subscription</AppText>
          <Notice message={`Current: ${names[u.plan]} · ${u.vehicleCount} registered vehicles`} />
          <SegmentedControl segments={options} value={tier} onChange={setTier} />
          {tier !== 'free' && <>
            <Badge label="Complimentary access — no charge" tone="info" />
            <SegmentedControl segments={[{ value: 'monthly', label: 'Monthly' }, { value: 'yearly', label: 'Yearly' }, { value: 'custom', label: 'Custom' }]} value={term} onChange={(v) => { setTerm(v); if (v !== 'custom') setExpiry(futureDate(v === 'monthly' ? 30 : 365)); }} />
            <TextField label="Expires (YYYY-MM-DD, Sri Lanka time)" value={expiry} onChangeText={setExpiry} placeholder="2027-01-31" error={!validExpiry ? 'Enter a future date' : undefined} />
          </>}
          <TextField label="Custom vehicle limit" value={limit} onChangeText={setLimit} keyboardType="number-pad" placeholder="Use plan default" error={!validLimit ? 'Enter a whole number from 1 to 100' : undefined} />
          <Notice message="Existing vehicle data is retained. New vehicle creation is blocked at the limit; Free plan access may lock extra vehicles." />
          <View style={[row, { justifyContent: 'space-between' }]}><AppText>Notify user by email</AppText><Switch accessibilityLabel="Notify user by email" value={notify} onValueChange={setNotify} /></View>
        </>}
        {mode === 'status' && <Notice message={u.suspendedAt ? 'The user will be able to sign in again.' : 'This revokes existing sessions and blocks sign-in. Data and billing are not deleted or cancelled.'} />}
        {mode === 'reset' && <Notice message="A short-lived reset code will be sent directly to the user. The admin cannot see it." />}
        <TextField label="Reason (required)" value={why} onChangeText={setWhy} maxLength={500} multiline placeholder="Explain why this change is needed" />
      </>}
    </View>
  </Sheet>;
}
