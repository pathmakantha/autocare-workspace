import React, { useState } from 'react';
import { Switch, View } from 'react-native';
import { apiClient } from '@/api/client';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextField } from '@/components/ui/TextField';
import { space } from '@/design/tokens';
import { adminError, LoadError, useAdminData } from './shared';
import { useAdminCopy } from '@/i18n/admin';
import { useAppSelector } from '@/redux/hooks';

const labels = {
  en: { title: 'Getting started and trial', claims: 'Trial claims', active: 'Active trials', readOnly: 'Only a super admin can change these settings.',
    edit: 'Edit settings', tutorial: 'Tutorial', checklist: 'Dashboard checklist', trial: 'Free trial',
    days: 'Trial length in days (1–90)', reason: 'Reason for change', note: 'A trial needs a bank card. It charges 0 at the start and then renews as Home monthly. Changes affect new trials only.', save: 'Save settings', cancel: 'Cancel' },
  si: { title: 'ආරම්භය සහ අත්හදා බැලීම', claims: 'අත්හදා බැලීම්', active: 'සක්‍රීය අත්හදා බැලීම්', readOnly: 'මෙම සැකසුම් වෙනස් කළ හැක්කේ ප්‍රධාන පරිපාලකට පමණි.',
    edit: 'සැකසුම් වෙනස් කරන්න', tutorial: 'භාවිත මාර්ගෝපදේශය', checklist: 'Dashboard පිරික්සුම් ලැයිස්තුව', trial: 'නොමිලේ අත්හදා බැලීම',
    days: 'අත්හදා බැලීමේ දින ගණන (1–90)', reason: 'වෙනස් කිරීමට හේතුව', note: 'අත්හදා බැලීමට බැංකු කාඩ්පතක් අවශ්‍යයි. ආරම්භයේ 0 අය වන අතර ඉන්පසු Home මාසිකව අලුත් වේ. වෙනස්කම් අලුත් අත්හදා බැලීම්වලට පමණක් බලපායි.', save: 'සුරකින්න', cancel: 'අවලංගු කරන්න' },
  ta: { title: 'தொடக்கம் மற்றும் இலவச முயற்சி', claims: 'முயற்சி கோரல்கள்', active: 'செயலில் உள்ள முயற்சிகள்', readOnly: 'முதன்மை நிர்வாகி மட்டுமே இந்த அமைப்புகளை மாற்றலாம்.',
    edit: 'அமைப்புகளை மாற்று', tutorial: 'வழிகாட்டி', checklist: 'முகப்புப் பட்டியல்', trial: 'இலவச முயற்சி',
    days: 'முயற்சி நாட்கள் (1–90)', reason: 'மாற்றத்திற்கான காரணம்', note: 'முயற்சிக்கு வங்கி அட்டை தேவை. தொடக்கத்தில் 0 வசூலிக்கப்பட்டு, பின்னர் Home மாதந்தோறும் புதுப்பிக்கப்படும். மாற்றங்கள் புதிய முயற்சிகளுக்கு மட்டுமே பொருந்தும்.', save: 'அமைப்புகளைச் சேமி', cancel: 'ரத்துசெய்' },
};

type Settings = { onboardingEnabled: boolean; checklistEnabled: boolean; trialEnabled: boolean;
  trialDays: number; claimed: number; active: number; canManage: boolean };

export function AdminExperience({ refreshKey }: { refreshKey: number }) {
  const t = useAdminCopy();
  const language = useAppSelector((s) => s.settings.language);
  const copy = labels[language === 'si' || language === 'ta' ? language : 'en'];
  const { data, error, reload } = useAdminData<Settings>('/admin/experience', undefined, refreshKey);
  const [draft, setDraft] = useState<Settings | null>(null);
  const [days, setDays] = useState('30');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const save = async () => {
    if (!draft || saving) return;
    setSaving(true); setSaveError('');
    try {
      await apiClient.patch('/admin/experience', { onboardingEnabled: draft.onboardingEnabled,
        checklistEnabled: draft.checklistEnabled, trialEnabled: draft.trialEnabled,
        trialDays: Number(days), reason: reason.trim() });
      setDraft(null); setReason(''); reload();
    } catch (e) { setSaveError(adminError(e, t)); }
    finally { setSaving(false); }
  };
  return <View style={{ gap: space[3], marginTop: space[5] }}>
    <AppText variant="h2">{copy.title}</AppText>
    {!!error && <LoadError error={error} onRetry={reload} />}
    {data && <Card style={{ gap: space[3] }}>
      <AppText>{copy.claims} {data.claimed} · {copy.active} {data.active}</AppText>
      {!data.canManage && <AppText color="textMuted">{copy.readOnly}</AppText>}
      {data.canManage && !draft && <Button label={copy.edit} variant="secondary" onPress={() => { setDraft(data); setDays(String(data.trialDays)); }} />}
      {draft && <View style={{ gap: space[3] }}>
        {(['onboardingEnabled', 'checklistEnabled', 'trialEnabled'] as const).map((key) => <View key={key} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <AppText style={{ flex: 1 }}>{key === 'onboardingEnabled' ? copy.tutorial : key === 'checklistEnabled' ? copy.checklist : copy.trial}</AppText>
          <Switch accessibilityLabel={key} value={draft[key]} onValueChange={(value) => setDraft({ ...draft, [key]: value })} />
        </View>)}
        <TextField label={copy.days} value={days} onChangeText={setDays} keyboardType="number-pad" />
        <TextField label={copy.reason} value={reason} onChangeText={setReason} maxLength={500} />
        <AppText variant="small" color="textMuted">{copy.note}</AppText>
        {!!saveError && <AppText color="dangerText">{saveError}</AppText>}
        <Button label={copy.save} loading={saving} disabled={!Number.isInteger(Number(days)) || Number(days) < 1 || Number(days) > 90 || reason.trim().length < 3} onPress={() => void save()} />
        <Button label={copy.cancel} variant="ghost" onPress={() => setDraft(null)} />
      </View>}
    </Card>}
  </View>;
}
