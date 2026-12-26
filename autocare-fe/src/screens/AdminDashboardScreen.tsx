import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { apiClient } from '@/api/client';
import { space } from '@/design/tokens';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { groupDigits, formatMoney } from '@/utils/format';
import { Screen } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { AreaChart, BarChart } from '@/components/ui/Charts';
import { ErrorState, ListSkeleton } from '@/components/ui/Feedback';
import { ListGroup, ListRow } from '@/components/ui/ListRow';
import { AdminUsers } from '@/components/admin/AdminUsers';
import { AdminDropOffs } from '@/components/admin/AdminDropOffs';
import { AdminPlans } from '@/components/admin/AdminPlans';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SectionHeader } from '@/components/ui/SectionHeader';

/**
 * Owner-only dashboard. The API decides who may see it (ADMIN_EMAILS on the server);
 * overview numbers are counts only; user management is server-authorized separately. Owner-facing, so
 * the copy is English only rather than going through the translated UI strings.
 */
interface AdminStats {
  generatedAt: string;
  users: { total: number; new7d: number; new30d: number; google: number; signups: { day: string; count: number }[] };
  pro: {
    active: number;
    paying: number;
    other: number;
    expiringIn30d: number;
    cancelled: number;
    pendingCheckouts30d: number;
    price: { amount: number; currency: string; period: string };
    monthlyRevenue: number;
    monthlyRevenueUsd?: number;
  };
  usage: { vehicles: number; services: number; expenses: number; fuelLogs: number; documents: number };
  traffic:
    | null
    | { error: string }
    | { days: { date: string; requests: number; pageViews: number; visitors: number }[]; topCountries: { country: string; requests: number }[] };
  spendings: { items: { name: string; amount: number; currency: string; period: string; monthly: number; note?: string }[]; error?: string };
}

const n = (v: number) => groupDigits(v);

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  const { isMobile } = useBreakpoint();
  return (
    <Card style={{ flexBasis: isMobile ? '47%' : '23%', flexGrow: 1 }} padding={space[4]}>
      <AppText variant="small" color="textMuted">
        {label}
      </AppText>
      <AppText variant="metric" style={{ marginTop: space[1] }}>
        {value}
      </AppText>
      {!!hint && (
        <AppText variant="caption" color="textSubtle" style={{ marginTop: space[1] }}>
          {hint}
        </AppText>
      )}
    </Card>
  );
}

function StatRow({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[3] }}>{children}</View>;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: space[6] }}>
      <SectionHeader title={title} />
      {children}
    </View>
  );
}

export default function AdminDashboardScreen() {
  const [tab, setTab] = useState<'overview' | 'users' | 'plans' | 'dropoffs'>('overview');
  const [refreshKey, setRefreshKey] = useState(0);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [error, setError] = useState<{ unavailable: boolean } | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const { data } = await apiClient.get<AdminStats>('/admin/stats', { timeout: 20000 });
      setStats(data);
      setError(null);
    } catch (e) {
      setError({ unavailable: (e as { response?: { status?: number } })?.response?.status === 404 });
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const updated = stats ? new Date(stats.generatedAt).toLocaleString() : undefined;

  return (
    <Screen back title="Admin dashboard" subtitle={updated ? `Updated ${updated}` : 'RiyaLog'} crumbs={['Profile', 'Admin']} refreshing={refreshing} onRefresh={() => { if (tab === 'overview') void load(); else setRefreshKey((n) => n + 1); }}>
      <View style={{ marginBottom: space[4] }}><SegmentedControl segments={[{ value: 'overview', label: 'Overview' }, { value: 'users', label: 'Users' }, { value: 'plans', label: 'Plans' }, { value: 'dropoffs', label: 'Checkout' }]} value={tab} onChange={setTab} /></View>
      {tab === 'users' && <AdminUsers refreshKey={refreshKey} />}
      {tab === 'plans' && <AdminPlans refreshKey={refreshKey} />}
      {tab === 'dropoffs' && <AdminDropOffs refreshKey={refreshKey} />}
      {tab === 'overview' && <>
      {!stats && !error && <ListSkeleton rows={4} />}
      {!stats && error && <ErrorState onRetry={error.unavailable ? undefined : load} unavailable={error.unavailable} />}
      {stats && <Dashboard stats={stats} />}
      </>}
    </Screen>
  );
}

function Dashboard({ stats }: { stats: AdminStats }) {
  const { users, pro, usage, traffic, spendings } = stats;
  const signups = users.signups.slice(-14);
  const trafficOk = traffic && !('error' in traffic) ? traffic : null;
  const trafficTotals = trafficOk?.days.reduce(
    (t, d) => ({ requests: t.requests + d.requests, pageViews: t.pageViews + d.pageViews, visitors: t.visitors + d.visitors }),
    { requests: 0, pageViews: 0, visitors: 0 }
  );
  const monthlyByCurrency = spendings.items.reduce<Record<string, number>>((acc, s) => {
    acc[s.currency] = (acc[s.currency] ?? 0) + s.monthly;
    return acc;
  }, {});

  return (
    <>
      <SectionHeader title="Users" />
      <StatRow>
        <Stat label="Total users" value={n(users.total)} hint={`${n(users.google)} via Google`} />
        <Stat label="New (7 days)" value={n(users.new7d)} />
        <Stat label="New (30 days)" value={n(users.new30d)} />
        <Stat label="Vehicles" value={n(usage.vehicles)} />
      </StatRow>
      <Card style={{ marginTop: space[3] }}>
        <AppText variant="small" color="textMuted" style={{ marginBottom: space[2] }}>
          Signups, last 14 days
        </AppText>
        <BarChart
          data={signups.map((s) => ({ label: s.day.slice(8), value: s.count }))}
          accessibilityLabel={`Signups over the last 14 days: ${signups.reduce((t, s) => t + s.count, 0)} in total`}
        />
      </Card>

      <Section title="RiyaLog Home (Pro)">
        <StatRow>
          <Stat label="Active Pro" value={n(pro.active)} hint={`${n(pro.paying)} paying, ${n(pro.other)} other`} />
          <Stat label="Monthly revenue" value={[formatMoney(pro.monthlyRevenue, pro.price.currency), ...(pro.monthlyRevenueUsd ? [formatMoney(pro.monthlyRevenueUsd, 'USD', 2)] : [])].join(' + ')} hint={`${formatMoney(pro.price.amount, pro.price.currency)} / ${pro.price.period}`} />
          <Stat label="Expiring in 30 days" value={n(pro.expiringIn30d)} />
          <Stat label="Cancelled" value={n(pro.cancelled)} hint={`${n(pro.pendingCheckouts30d)} unfinished checkouts (30 days)`} />
        </StatRow>
      </Section>

      <Section title="Website traffic (Cloudflare zone, 30 days)">
        {!traffic && (
          <Card>
            <AppText variant="small" color="textMuted">
              Website traffic unavailable. Analytics is not connected on this API environment.
            </AppText>
          </Card>
        )}
        {traffic && 'error' in traffic && (
          <Card>
            <AppText variant="small" color="dangerText">
              {traffic.error}
            </AppText>
          </Card>
        )}
        {trafficOk && trafficTotals && (
          <>
            <StatRow>
              <Stat label="Visitors" value={n(trafficTotals.visitors)} hint="Sum of daily uniques" />
              <Stat label="Page views" value={n(trafficTotals.pageViews)} />
              <Stat label="Requests" value={n(trafficTotals.requests)} />
              <Stat label="Top country" value={trafficOk.topCountries[0]?.country ?? '-'} />
            </StatRow>
            {trafficOk.days.length > 1 && (
              <Card style={{ marginTop: space[3] }}>
                <AppText variant="small" color="textMuted" style={{ marginBottom: space[2] }}>
                  Daily visitors
                </AppText>
                <AreaChart values={trafficOk.days.map((d) => d.visitors)} accessibilityLabel={`Daily visitors over ${trafficOk.days.length} days`} />
              </Card>
            )}
          </>
        )}
      </Section>

      <Section title="Spendings">
        {spendings.error && (
          <AppText variant="small" color="dangerText" style={{ marginBottom: space[2] }}>
            {spendings.error}
          </AppText>
        )}
        {spendings.items.length === 0 ? (
          <Card>
            <AppText variant="small" color="textMuted">
              No costs added yet. Set ADMIN_SPENDINGS on the API.
            </AppText>
          </Card>
        ) : (
          <>
            <StatRow>
              {Object.entries(monthlyByCurrency).map(([cur, total]) => (
                <Stat key={cur} label={`Per month (${cur})`} value={formatMoney(total, cur, total % 1 ? 2 : 0)} hint={`${formatMoney(total * 12, cur)} per year`} />
              ))}
            </StatRow>
            <View style={{ marginTop: space[3] }}>
              <ListGroup>
                {spendings.items.map((s) => (
                  <ListRow
                    key={s.name}
                    title={s.name}
                    subtitle={s.note}
                    right={
                      <AppText variant="small" color="textMuted">
                        {formatMoney(s.amount, s.currency, s.amount % 1 ? 2 : 0)} / {s.period}
                      </AppText>
                    }
                  />
                ))}
              </ListGroup>
            </View>
          </>
        )}
      </Section>

      <Section title="App usage">
        <StatRow>
          <Stat label="Service records" value={n(usage.services)} />
          <Stat label="Expenses" value={n(usage.expenses)} />
          <Stat label="Fuel logs" value={n(usage.fuelLogs)} />
          <Stat label="Documents" value={n(usage.documents)} />
        </StatRow>
      </Section>
    </>
  );
}
