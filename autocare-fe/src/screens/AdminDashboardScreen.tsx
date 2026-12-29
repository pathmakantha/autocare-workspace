import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Lock } from 'lucide-react-native';
import { space } from '@/design/tokens';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useUi } from '@/hooks/useUi';
import { useAdminCopy } from '@/i18n/admin';
import { fmt } from '@/i18n/ui';
import { Screen } from '@/components/shell/Screen';
import { EmptyState } from '@/components/ui/Feedback';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { AdminAudit } from '@/components/admin/AdminAudit';
import { AdminDropOffs } from '@/components/admin/AdminDropOffs';
import { AdminFeedback } from '@/components/admin/AdminFeedback';
import { AdminHealth } from '@/components/admin/AdminHealth';
import { AdminOverview, type AdminStats } from '@/components/admin/AdminOverview';
import { AdminPayments } from '@/components/admin/AdminPayments';
import { AdminPlans } from '@/components/admin/AdminPlans';
import { AdminSubscriptions } from '@/components/admin/AdminSubscriptions';
import { AdminUsers, AdminUserSheet } from '@/components/admin/AdminUsers';
import { dayTime, useAdminData, type Environment } from '@/components/admin/shared';

const TABS = ['overview', 'users', 'subscriptions', 'payments', 'dropoffs', 'feedback', 'health', 'plans', 'audit'] as const;
type Tab = (typeof TABS)[number];

/**
 * Owner-only admin panel. The API decides who may see it (ADMIN_EMAILS) and who may change
 * something (SUPER_ADMIN_EMAILS); this screen only hides what the API would refuse anyway.
 */
export default function AdminDashboardScreen() {
  const t = useAdminCopy();
  const ui = useUi();
  const { isDesktop } = useBreakpoint();
  const [tab, setTab] = useState<Tab>('overview');
  const [refreshKey, setRefreshKey] = useState(0);
  const [environment, setEnvironment] = useState<Environment>();
  const [userId, setUserId] = useState<string | null>(null);
  const stats = useAdminData<AdminStats>('/admin/stats', undefined, refreshKey);
  const refresh = () => setRefreshKey((n) => n + 1);
  const tabs = TABS.map((value) => ({ value, label: t.tabs[value] }));
  const billing = { refreshKey, environment, onEnvironment: setEnvironment };

  // The API answers 404 to anyone who is not an admin, so it never confirms that the panel exists.
  if ((stats.error as { response?: { status?: number } } | null)?.response?.status === 404) {
    return <Screen back title={t.title} crumbs={[t.profile, t.admin]}><EmptyState icon={Lock} title={t.notAdmin} body={t.notAdminHint} /></Screen>;
  }

  return (
    <Screen back title={t.title} subtitle={stats.data ? fmt(t.updated, { time: dayTime(stats.data.generatedAt, ui) }) : 'RiyaLog'} crumbs={[t.profile, t.admin]}
      refreshing={tab === 'overview' && refreshKey > 0 && !stats.data && !stats.error} onRefresh={refresh}>
      <View style={{ marginBottom: space[4] }}>
        {isDesktop ? <SegmentedControl segments={tabs} value={tab} onChange={setTab} accessibilityLabel={t.title} />
          : <ScrollView horizontal showsHorizontalScrollIndicator={false}><ChipGroup options={tabs} selected={[tab]} onChange={([next]) => setTab(next)} accessibilityLabel={t.title} /></ScrollView>}
      </View>
      {tab === 'overview' && <AdminOverview stats={stats.data} error={stats.error} onRetry={stats.reload} {...billing} />}
      {tab === 'users' && <AdminUsers refreshKey={refreshKey} onOpenUser={setUserId} />}
      {tab === 'subscriptions' && <AdminSubscriptions {...billing} onOpenUser={setUserId} />}
      {tab === 'payments' && <AdminPayments {...billing} onOpenUser={setUserId} />}
      {tab === 'dropoffs' && <AdminDropOffs refreshKey={refreshKey} />}
      {tab === 'feedback' && <AdminFeedback refreshKey={refreshKey} onOpenUser={setUserId} />}
      {tab === 'health' && <AdminHealth {...billing} onOpenUser={setUserId} />}
      {tab === 'plans' && <AdminPlans refreshKey={refreshKey} />}
      {tab === 'audit' && <AdminAudit refreshKey={refreshKey} onOpenUser={setUserId} />}
      {userId && <AdminUserSheet key={userId} id={userId} onClose={() => setUserId(null)} onChanged={refresh} />}
    </Screen>
  );
}
