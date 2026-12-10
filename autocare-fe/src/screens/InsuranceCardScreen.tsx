import { useVehicles } from '@/hooks/useVehicles';
import React, { useEffect, useMemo, useState } from 'react';
import { Image, Linking, Pressable, View } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Eye, FilePlus2, ShieldCheck } from 'lucide-react-native';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchDocumentFile } from '@/redux/slices/documentsSlice';
import { VehicleDocument } from '@/types/document';
import { channelUrl, isChannelAvailable, verificationFor, ChannelKind } from '@/utils/insuranceVerification';
import { formatDate } from '@/utils/format';
import { useTheme } from '@/hooks/useTheme';
import { useTranslation } from '@/hooks/useTranslation';
import { useUi } from '@/hooks/useUi';
import { radius, space } from '@/design/tokens';
import { RootStackParamList } from '@/navigation/types';
import { Screen } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { Badge, Tone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { EmptyState } from '@/components/ui/Feedback';
import { HeroSurface } from '@/components/ui/HeroSurface';
import { IconTile } from '@/components/ui/IconTile';
import { ListGroup, ListRow } from '@/components/ui/ListRow';
import { Sheet } from '@/components/ui/Sheet';
import { useToast } from '@/components/ui/Toast';

type Nav = NativeStackNavigationProp<RootStackParamList, 'InsuranceCard'>;
type R = RouteProp<RootStackParamList, 'InsuranceCard'>;

/** Masks all but the last four characters, so a shoulder-surfer gets nothing useful. */
function maskReference(value: string) {
  return `${'•'.repeat(Math.max(value.length - 4, 3))} ${value.slice(-4)}`;
}

const isPreviewable = (data?: string | null) => !!data && /^data:image\/(jpeg|png|webp|heic);base64,/.test(data);

export default function InsuranceCardScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<R>();
  const dispatch = useAppDispatch();
  const { c } = useTheme();
  const t = useTranslation();
  const ui = useUi();
  const toast = useToast();

  const vehicles = useVehicles();
  const allDocuments = useAppSelector((s) => s.documents.documents);
  const isGuest = useAppSelector((s) => s.auth.isGuest);
  const region = useAppSelector((s) => s.settings.region);
  const privacyMode = useAppSelector((s) => s.settings.privacyMode);

  const [selectedVehicleId, setSelectedVehicleId] = useState(route.params?.vehicleId);
  const [revealed, setRevealed] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);

  const vehicle = vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0];

  // The newest insurance document on file is the one worth showing.
  const document: VehicleDocument | undefined = useMemo(() => {
    if (!vehicle) return undefined;
    return allDocuments
      .filter((d) => d.vehicleId === vehicle.id && d.type === 'INSURANCE')
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
  }, [allDocuments, vehicle]);

  // List responses omit fileData to stay light; guest documents already carry it.
  useEffect(() => {
    if (!isGuest && vehicle && document && !document.fileData) {
      dispatch(fetchDocumentFile({ vehicleId: vehicle.id, id: document.id }));
    }
  }, [dispatch, isGuest, vehicle, document]);

  useEffect(() => setRevealed(false), [selectedVehicleId]);

  const verification = verificationFor(region);
  const availableChannels = (verification?.channels ?? []).filter((ch) => isChannelAvailable(ch.kind));
  const ussdHidden = !!verification && verification.channels.some((ch) => ch.kind === 'ussd') && !availableChannels.some((ch) => ch.kind === 'ussd');

  const expiry = document?.extractedExpiry || vehicle?.insuranceExpiry || null;

  const status: { label: string; tone: Tone } = useMemo(() => {
    if (!expiry) return { label: t.notOnFile, tone: 'neutral' };
    const days = Math.ceil((new Date(expiry).getTime() - Date.now()) / 86400000);
    if (days < 0) return { label: ui.expired, tone: 'danger' };
    if (days <= 7) return { label: t.urgent, tone: 'danger' };
    if (days <= 30) return { label: ui.dueSoon, tone: 'warning' };
    return { label: ui.valid, tone: 'success' };
  }, [expiry, t, ui]);

  const openChannel = async (kind: ChannelKind) => {
    const channel = availableChannels.find((ch) => ch.kind === kind);
    if (!channel || !vehicle) return;
    try {
      await Linking.openURL(channelUrl(channel, vehicle.registrationNumber));
    } catch {
      toast(ui.errorBody, 'error');
    }
  };
  const channelLabel = (kind: ChannelKind) => (kind === 'ussd' ? t.dialUssd : kind === 'sms' ? t.smsVerify : t.callVerify);

  const crumbs = [ui.documentsWallet, t.insuranceCard];
  if (!vehicle) {
    return (
      <Screen back narrow title={t.insuranceCard} crumbs={crumbs}>
        <EmptyState icon={ShieldCheck} title={t.noVehiclesYet} />
      </Screen>
    );
  }

  const referenceValue = document?.referenceNumber || null;
  const referenceHidden = privacyMode && !revealed && !!referenceValue;
  const onHeroRow = (label: string, value: string, extra?: React.ReactNode) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space[3], paddingVertical: space[3] }}>
      <AppText variant="small" color={c.onHeroMuted}>
        {label}
      </AppText>
      <View style={{ flexShrink: 1, alignItems: 'flex-end' }}>
        <AppText variant="bodyStrong" color={c.onHero} numberOfLines={1} tabular>
          {value}
        </AppText>
        {extra}
      </View>
    </View>
  );

  return (
    <Screen back narrow title={t.insuranceCard} subtitle={t.insuranceCardSub} crumbs={crumbs}>
      {vehicles.length > 1 && (
        <View style={{ marginBottom: space[4] }}>
          <ChipGroup
            options={vehicles.map((v) => ({ value: v.id, label: v.name }))}
            selected={[vehicle.id]}
            onChange={(v) => v[0] && setSelectedVehicleId(v[0])}
            accessibilityLabel={ui.vehicle}
          />
        </View>
      )}

      <HeroSurface style={{ borderRadius: radius.lg, padding: space[5] }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[3] }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <AppText variant="overline" color={c.onHeroMuted}>
              {t.docTypeInsurance.toUpperCase()}
            </AppText>
            <AppText variant="h1" color={c.onHero} style={{ marginTop: space[1] }}>
              {vehicle.registrationNumber}
            </AppText>
            <AppText variant="small" color={c.onHeroMuted}>
              {[vehicle.brand, vehicle.model, vehicle.year].filter(Boolean).join(' · ')}
            </AppText>
          </View>
          <Badge label={status.label} tone={status.tone} />
        </View>
        <View style={{ marginTop: space[4], borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.14)' }}>
          {onHeroRow(t.validUntil, expiry ? formatDate(expiry, ui, { year: true }) : t.notOnFile)}
          {onHeroRow(t.insurerLabel, document?.extractedIssuer || t.notOnFile)}
          <Pressable
            onPress={() => referenceHidden && setRevealed(true)}
            disabled={!referenceHidden}
            accessibilityRole={referenceHidden ? 'button' : undefined}
            accessibilityHint={referenceHidden ? t.tapToReveal : undefined}
          >
            {onHeroRow(
              t.policyNo,
              referenceValue ? (referenceHidden ? maskReference(referenceValue) : referenceValue) : t.notOnFile,
              referenceHidden ? (
                <AppText variant="caption" color={c.onHeroMuted}>
                  {t.tapToReveal}
                </AppText>
              ) : null
            )}
          </Pressable>
        </View>
        {isPreviewable(document?.fileData) && (
          <Button label={t.viewDocument} icon={Eye} variant="secondary" onPress={() => setImageOpen(true)} style={{ marginTop: space[3] }} fullWidth />
        )}
      </HeroSurface>

      {!document && (
        <View style={{ marginTop: space[4] }}>
          <ListGroup>
            <ListRow
              icon={FilePlus2}
              title={t.addInsuranceCard}
              subtitle={t.noInsuranceCard}
              chevron
              onPress={() => navigation.navigate('AddDocument', { vehicleId: vehicle.id })}
            />
          </ListGroup>
        </View>
      )}

      {verification && (
        <Card style={{ marginTop: space[5] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
            <IconTile icon={ShieldCheck} tone="success" />
            <View style={{ flex: 1, minWidth: 0 }}>
              <AppText variant="overline" color="textMuted">
                {t.officialVerification.toUpperCase()}
              </AppText>
              <AppText variant="title">{verification.authority}</AppText>
            </View>
          </View>
          <AppText variant="small" color="textMuted" style={{ marginTop: space[3] }}>
            {t.verifyDesc}
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], marginTop: space[4] }}>
            {availableChannels.map((ch) => (
              <Button key={ch.kind} label={channelLabel(ch.kind)} variant="secondary" onPress={() => openChannel(ch.kind)} style={{ flexGrow: 1 }} />
            ))}
          </View>
          {ussdHidden && (
            <AppText variant="caption" color="textMuted" style={{ marginTop: space[3] }}>
              {t.ussdIosNote}
            </AppText>
          )}
        </Card>
      )}

      <AppText variant="caption" color="textMuted" style={{ marginTop: space[4] }}>
        {t.cardIssuerNote}
      </AppText>

      <Sheet visible={imageOpen} onClose={() => setImageOpen(false)} title={t.docTypeInsurance}>
        {isPreviewable(document?.fileData) && (
          <Image source={{ uri: document!.fileData! }} style={{ width: '100%', aspectRatio: 1.4, borderRadius: radius.input }} resizeMode="contain" accessibilityLabel={t.docTypeInsurance} />
        )}
      </Sheet>
    </Screen>
  );
}
