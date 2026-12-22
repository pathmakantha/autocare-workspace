import React, { useEffect, useState } from 'react';
import { View, Switch } from 'react-native';
import { apiClient } from '@/api/client';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextField } from '@/components/ui/TextField';
import { Sheet } from '@/components/ui/Sheet';
import { ListSkeleton } from '@/components/ui/Feedback';
import { space } from '@/design/tokens';
import { errorMessage } from '@/data/useDataActions';

type Plan = { id: 'free' | 'home' | 'homePlus'; vehicleLimit: number; manualGrantsEnabled: boolean; billing: string };
const titles = { free: 'Free', home: 'RiyaLog Home', homePlus: 'RiyaLog Home Plus' };
export function AdminPlans({ refreshKey }: { refreshKey: number }) {
  const [data, setData] = useState<{ plans: Plan[]; canManage: boolean } | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [edit, setEdit] = useState<Plan | null>(null);
  const [limit, setLimit] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setError(''); setData(null);
    apiClient.get('/admin/plans', { signal: controller.signal }).then(({ data }) => { if (!controller.signal.aborted) setData(data); })
      .catch((e) => { if (!controller.signal.aborted) setError(errorMessage(e, 'Could not load plans')); });
    return () => controller.abort();
  }, [refreshKey, revision]);
  const valid = /^\d+$/.test(limit) && Number(limit) >= 1 && Number(limit) <= 100 && reason.trim().length >= 3;
  const save = async () => {
    if (!valid || !edit || saving) return;
    setSaving(true); setError('');
    try {
      await apiClient.patch(`/admin/plans/${edit.id}`, { vehicleLimit: Number(limit), manualGrantsEnabled: enabled, reason: reason.trim() });
      setEdit(null); setRevision((n) => n + 1); setNotice('Plan settings updated.');
    } catch (e) { setError(errorMessage(e, 'Could not save plan')); }
    finally { setSaving(false); }
  };
  return <View style={{ gap: space[3] }}>
    <AppText variant="h2">Plan management</AppText>
    <AppText variant="small" color="textMuted">Manage default vehicle limits and manual grant availability. PayHere pricing and checkout are managed separately.</AppText>
    {!!notice && <AppText variant="small" color="successText">{notice}</AppText>}
    {!!error && !edit && <Card><AppText color="dangerText">{error}</AppText><Button label="Retry" onPress={() => setRevision((n) => n + 1)} /></Card>}
    {!data && !error && <ListSkeleton rows={3} />}
    {data?.plans.map((p) => <Card flat key={p.id} style={{ gap: space[3] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space[2] }}>
        <AppText variant="title" style={{ flexGrow: 1 }}>{titles[p.id]}</AppText>
        <Badge label={p.manualGrantsEnabled ? 'Manual grants enabled' : 'Manual grants disabled'} tone={p.manualGrantsEnabled ? 'success' : 'neutral'} />
      </View>
      <AppText variant="h2">{p.vehicleLimit} vehicles</AppText>
      <AppText color="textMuted" variant="small">{p.billing}</AppText>
      {data.canManage && <Button label="Edit plan settings" variant="secondary" onPress={() => { setEdit(p); setLimit(String(p.vehicleLimit)); setEnabled(p.manualGrantsEnabled); setReason(''); setError(''); setNotice(''); }} />}
    </Card>)}
    {edit && <Sheet visible onClose={() => { if (!saving) setEdit(null); }} title={titles[edit.id]} subtitle="Edit plan settings" footer={<Button label="Save settings" loading={saving} disabled={!valid} onPress={save} />}>
      <TextField label="Default vehicle limit" value={limit} onChangeText={setLimit} keyboardType="number-pad" />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2], marginBottom: space[3] }}>
        <AppText style={{ flexShrink: 1 }}>Allow new manual grants</AppText><Switch accessibilityLabel="Allow new manual grants" value={enabled} disabled={edit.id === 'free'} onValueChange={setEnabled} />
      </View>
      <TextField label="Reason (required)" value={reason} onChangeText={setReason} maxLength={500} multiline />
      <AppText variant="small" color="textMuted">Changing this limit affects all accounts on this tier without a custom override. Vehicle records are not deleted. Existing billing is not changed.</AppText>
      {!!error && <AppText color="dangerText" accessibilityRole="alert">{error}</AppText>}
    </Sheet>}
  </View>;
}
