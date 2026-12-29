import React, { useState } from 'react';
import { View, Switch } from 'react-native';
import { apiClient } from '@/api/client';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ListSkeleton } from '@/components/ui/Feedback';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/ui/Toast';
import { space } from '@/design/tokens';
import { useAdminCopy } from '@/i18n/admin';
import { fmt } from '@/i18n/ui';
import { adminError, LoadError, Notice, row, useAdminData, type Tier } from './shared';
import { AdminExperience } from './AdminExperience';

type Plan = { id: Tier; vehicleLimit: number; manualGrantsEnabled: boolean; billing: string };

export function AdminPlans({ refreshKey }: { refreshKey: number }) {
  const t = useAdminCopy();
  const toast = useToast();
  const { data, error, reload } = useAdminData<{ plans: Plan[]; canManage: boolean }>('/admin/plans', undefined, refreshKey);
  const [edit, setEdit] = useState<Plan | null>(null);
  const [limit, setLimit] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const validLimit = /^\d+$/.test(limit) && Number(limit) >= 1 && Number(limit) <= 100;
  const save = async () => {
    if (!edit || saving) return;
    setSaving(true); setSaveError('');
    try {
      await apiClient.patch(`/admin/plans/${edit.id}`, { vehicleLimit: Number(limit), manualGrantsEnabled: enabled, reason: reason.trim() });
      setEdit(null); reload(); toast(t.planSettingsSaved);
    } catch (e) { setSaveError(adminError(e, t)); }
    finally { setSaving(false); }
  };
  return <View style={{ gap: space[3] }}>
    <AppText variant="h2">{t.plansTitle}</AppText>
    <Notice message={t.plansSub} />
    {!!error && <LoadError error={error} onRetry={reload} />}
    {!data && !error && <ListSkeleton rows={3} />}
    {data?.plans.map((p) => <Card flat key={p.id} style={{ gap: space[3] }}>
      <View style={row}>
        <AppText variant="title" style={{ flexGrow: 1 }}>{t.planName[p.id]}</AppText>
        <Badge label={p.manualGrantsEnabled ? t.grantsOn : t.grantsOff} tone={p.manualGrantsEnabled ? 'success' : 'neutral'} />
      </View>
      <AppText variant="h2">{fmt(t.vehiclesN, { n: p.vehicleLimit })}</AppText>
      <Notice message={p.billing} />
      {data.canManage && <Button label={t.editPlan} variant="secondary" onPress={() => { setEdit(p); setLimit(String(p.vehicleLimit)); setEnabled(p.manualGrantsEnabled); setReason(''); setSaveError(''); }} />}
    </Card>)}
    {edit && <Sheet visible onClose={() => { if (!saving) setEdit(null); }} title={t.planName[edit.id]} subtitle={t.editPlan}
      footer={<Button label={t.saveSettings} loading={saving} disabled={!validLimit || reason.trim().length < 3} onPress={save} />}>
      <TextField label={t.defaultLimit} value={limit} onChangeText={setLimit} keyboardType="number-pad" error={limit && !validLimit ? t.limitError : undefined} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2], marginBottom: space[3] }}>
        <AppText style={{ flexShrink: 1 }}>{t.allowGrants}</AppText><Switch accessibilityLabel={t.allowGrants} value={enabled} disabled={edit.id === 'free'} onValueChange={setEnabled} />
      </View>
      <TextField label={t.reason} hint={t.reasonHint} value={reason} onChangeText={setReason} maxLength={500} multiline />
      <Notice message={t.limitWarning} />
      {!!saveError && <Notice message={saveError} tone="dangerText" />}
    </Sheet>}
    <AdminExperience refreshKey={refreshKey} />
  </View>;
}
