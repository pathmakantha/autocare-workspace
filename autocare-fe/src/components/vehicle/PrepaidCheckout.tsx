import { useCallback, useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import apiClient from '@/api/client';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { useRefreshAccount } from '@/data/AccountDataContext';
import { space } from '@/design/tokens';
import { usePlanCopy } from '@/hooks/usePlanCopy';
import { useUi } from '@/hooks/useUi';
import { useAppSelector } from '@/redux/hooks';
import { openPayHere } from './ProCheckout';

const words = {
  en: {
    title: 'Test prepaid access', sim: 'Simulation only. No money moves and no data goes to PayHere.',
    test: 'PayHere Sandbox. Use only test billing details and test cards.',
    note: 'One payment. No automatic renewal.', month: '1 month', year: '1 year',
    success: 'Simulate success', failed: 'Simulate failure', cancel: 'Cancel simulation',
    start: 'Start simulation', history: 'Recent test orders', until: 'Access until', policies: 'Terms, refunds and privacy',
    PAID: 'Payment confirmed', FAILED: 'Payment failed', CANCELLED: 'Cancelled', PENDING: 'Awaiting confirmation',
    EXPIRED: 'Checkout expired', REVERSED: 'Reversed', REVIEW: 'Contact support before paying again',
  },
  si: {
    title: 'පෙර ගෙවීම පරීක්ෂා කරන්න', sim: 'අනුකරණයක් පමණි. මුදල් අය නොවේ. PayHere වෙත දත්ත නොයැවේ.',
    test: 'PayHere Sandbox. පරීක්ෂණ විස්තර සහ කාඩ්පත් පමණක් භාවිත කරන්න.',
    note: 'එක් ගෙවීමකි. ස්වයංක්‍රීයව අලුත් නොවේ.', month: 'මාසයක්', year: 'වසරක්',
    success: 'සාර්ථක ගෙවීමක් අනුකරණය කරන්න', failed: 'අසාර්ථක ගෙවීමක් අනුකරණය කරන්න', cancel: 'අනුකරණය අවලංගු කරන්න',
    start: 'අනුකරණය අරඹන්න', history: 'මෑත පරීක්ෂණ ඇණවුම්', until: 'ප්‍රවේශය අවසන් වන දිනය', policies: 'කොන්දේසි, මුදල් ආපසු ගෙවීම් සහ රහස්‍යතාව',
    PAID: 'ගෙවීම තහවුරුයි', FAILED: 'ගෙවීම අසාර්ථකයි', CANCELLED: 'අවලංගු කළා', PENDING: 'තහවුරු වන තෙක් රැඳී සිටින්න',
    EXPIRED: 'ගෙවීම් කාලය අවසන්', REVERSED: 'ගෙවීම ආපසු හරවා ඇත', REVIEW: 'නැවත ගෙවීමට පෙර අප අමතන්න',
  },
  ta: {
    title: 'முன்பணச் சோதனை', sim: 'உருவகச் சோதனை மட்டுமே. பணம் வசூலிக்கப்படாது. PayHere க்கு தரவு அனுப்பப்படாது.',
    test: 'PayHere Sandbox. சோதனை விவரங்களையும் அட்டைகளையும் மட்டும் பயன்படுத்தவும்.',
    note: 'ஒரே கட்டணம். தானாகப் புதுப்பிக்கப்படாது.', month: '1 மாதம்', year: '1 ஆண்டு',
    success: 'வெற்றியை உருவகப்படுத்து', failed: 'தோல்வியை உருவகப்படுத்து', cancel: 'சோதனையை ரத்து செய்',
    start: 'சோதனையைத் தொடங்கு', history: 'சமீபத்திய சோதனை ஆர்டர்கள்', until: 'அணுகல் முடியும் தேதி', policies: 'விதிமுறைகள், பணம் திரும்பப் பெறுதல் மற்றும் தனியுரிமை',
    PAID: 'கட்டணம் உறுதியானது', FAILED: 'கட்டணம் தோல்வி', CANCELLED: 'ரத்து செய்யப்பட்டது', PENDING: 'உறுதிப்படுத்தல் நிலுவையில் உள்ளது',
    EXPIRED: 'காலாவதியானது', REVERSED: 'திருப்பப்பட்டது', REVIEW: 'மீண்டும் செலுத்தும் முன் உதவி பெறவும்',
  },
};
const offers = { homeMonth: 390, homeYear: 3900, plusMonth: 990, plusYear: 9900 };
type Offer = keyof typeof offers;
type Order = {
  id: string; offer: Offer; amount: string; paidUntil: string | null;
  status: 'PAID' | 'FAILED' | 'CANCELLED' | 'PENDING' | 'EXPIRED' | 'REVERSED' | 'REVIEW';
};
type State = { available: boolean; simulation: boolean; orders: Order[] };
const empty = { firstName: '', lastName: '', phone: '', address: '', city: '' };

export function PrepaidCheckout({ active }: { active: boolean }) {
  const language = useAppSelector(s => s.settings.language);
  const lang = language === 'si' || language === 'ta' ? language : 'en';
  const t = words[lang];
  const copy = usePlanCopy();
  const ui = useUi();
  const refresh = useRefreshAccount();
  const [state, setState] = useState<State>();
  const [offer, select] = useState<Offer>();
  const [details, edit] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const load = useCallback(async () => {
    const { data } = await apiClient.get<State>('/billing/lite');
    setState(data);
    setError(false);
  }, []);
  useFocusEffect(useCallback(() => { void load().catch(() => setError(true)); }, [load]));
  const latest = state?.orders?.[0];
  const pending = latest?.status === 'PENDING';
  useEffect(() => {
    if (!pending || state?.simulation) return;
    let remaining = 12;
    const timer = setInterval(() => {
      void load().catch(() => setError(true));
      if (--remaining === 0) clearInterval(timer);
    }, 5000);
    return () => clearInterval(timer);
  }, [pending, state?.simulation, load]);
  useEffect(() => {
    if (latest?.status === 'PAID' && !active && latest.paidUntil && Date.parse(latest.paidUntil) > Date.now()) {
      void refresh();
    }
  }, [latest?.status, latest?.paidUntil, active, refresh]);

  async function submit(code?: string) {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      if (code) {
        await apiClient.post('/billing/lite/simulate', { id: latest?.id, code });
      } else {
        const { data } = await apiClient.post('/billing/lite', {
          offer, billing: state?.simulation ? undefined : details,
        });
        if (!data.simulation) {
          if (data.action !== 'https://sandbox.payhere.lk/pay/checkout') throw Error('Sandbox only');
          openPayHere(data.action, data.fields);
          return;
        }
        select(undefined);
      }
      await load();
    } catch {
      setError(true);
    } finally { setBusy(false); }
  }
  if (!state?.available) return error ? <AppText color="dangerText">{ui.errorBody}</AppText> : null;
  const label = (key: Offer) => 'Home' + (key.startsWith('plus') ? ' Plus' : '') + ' · ' +
    (key.endsWith('Year') ? t.year : t.month) + ' · LKR ' + offers[key].toLocaleString('en-US');
  const fields = { firstName: copy.billingFirstName, lastName: copy.billingLastName, phone: copy.billingPhone,
    address: copy.billingAddress, city: copy.billingCity };
  const message = state.simulation ? t.sim : t.test;
  const proceed = state.simulation ? t.start : copy.payHere;
  const returned = new URLSearchParams(window.location.search).get('lite') === 'cancelled';
  return (
    <Card flat style={{ padding: space[4], gap: space[3] }}>
      <AppText variant="title">{t.title}</AppText>
      <AppText>{message} {t.note}</AppText>
      <Button variant="ghost" size="md" label={t.policies}
        onPress={() => Linking.openURL('https://stag.riyalog.com/' + lang + '/legal')} />
      {pending && state.simulation && <>
        <AppText variant="bodyStrong">{label(latest.offer)}</AppText>
        <Button disabled={busy} label={t.success} onPress={() => submit('2')} />
        <Button disabled={busy} variant="secondary" label={t.failed} onPress={() => submit('-2')} />
        <Button disabled={busy} variant="ghost" label={t.cancel} onPress={() => submit('-1')} />
      </>}
      {pending && !state.simulation && <>
        {returned && <AppText>{copy.checkoutCancelled}</AppText>}
        <Button variant="secondary" label={t.PENDING} onPress={() => load().catch(() => setError(true))} />
      </>}
      {!pending && !active && latest?.status !== 'REVIEW' && (Object.keys(offers) as Offer[]).map(key =>
        <Button variant="secondary" key={key} label={label(key)} onPress={() => { select(key); setError(false); }} />)}
      {error && !offer && <AppText color="dangerText">{ui.errorBody}</AppText>}
      {latest && <AppText variant="label">{t.history}</AppText>}
      {state.orders.map(order => <View key={order.id}>
        <AppText variant="bodyStrong">{t[order.status]} · {label(order.offer)}</AppText>
        {order.paidUntil && <AppText>{t.until} {new Date(order.paidUntil).toLocaleDateString(lang + '-LK')}</AppText>}
        <AppText selectable variant="caption">{order.id}</AppText>
      </View>)}
      <Sheet visible={!!offer} title={offer ? label(offer) : ''} onClose={() => select(undefined)}
        footer={<Button label={proceed} loading={busy} onPress={() => submit()}
          disabled={!state.simulation && Object.values(details).some(v => !v.trim())} />}>
        <AppText>{message} {t.note}</AppText>
        {!state.simulation && (Object.keys(empty) as (keyof typeof empty)[]).map(key =>
          <TextField key={key} label={fields[key]} value={details[key]}
            onChangeText={value => edit(previous => ({ ...previous, [key]: value }))} />)}
        {error && <AppText color="dangerText">{ui.errorBody}</AppText>}
      </Sheet>
    </Card>
  );
}
