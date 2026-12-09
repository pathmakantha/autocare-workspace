import React from 'react';
import { Linking, View } from 'react-native';
import { Ambulance, Flame, Phone, ShieldAlert, Truck } from 'lucide-react-native';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { Region, setRegion } from '@/redux/slices/settingsSlice';
import { useTheme } from '@/hooks/useTheme';
import { useTranslation } from '@/hooks/useTranslation';
import { useUi } from '@/hooks/useUi';
import { space } from '@/design/tokens';
import { REGIONS, REGION_ORDER } from '@/utils/currency';
import { Screen } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { ListGroup, ListRow } from '@/components/ui/ListRow';
import { useToast } from '@/components/ui/Toast';

const CONTACT_ICON = { police: ShieldAlert, ambulance: Ambulance, fire: Flame, towing: Truck } as const;

/** Emergency numbers for the selected country. Tapping a row opens the phone dialler. */
export default function EmergencyScreen() {
  const dispatch = useAppDispatch();
  const { c } = useTheme();
  const t = useTranslation();
  const ui = useUi();
  const toast = useToast();
  const region = useAppSelector((s) => s.settings.region);
  const info = REGIONS[region] || REGIONS.OTHER;

  const call = (number: string) => {
    Linking.openURL(`tel:${number.replace(/\s/g, '')}`).catch(() => toast(ui.errorBody, 'error'));
  };

  return (
    <Screen back title={t.emergency} subtitle={t.emergencyDesc} crumbs={[ui.profileTitle, t.emergency]} narrow>
      <ChipGroup
        options={REGION_ORDER.map((r) => ({ value: r, label: `${REGIONS[r].flag} ${r === 'OTHER' ? t.countryOther : REGIONS[r].label}` }))}
        selected={[region]}
        onChange={(v) => v[0] && dispatch(setRegion(v[0] as Region))}
        accessibilityLabel={ui.countryUnits}
      />
      <View style={{ height: space[5] }} />
      <ListGroup>
        {info.contacts.map((contact) => {
          const urgent = contact.key === 'police' || contact.key === 'ambulance';
          return (
            <ListRow
              key={contact.key}
              icon={CONTACT_ICON[contact.key]}
              iconTone={urgent ? 'danger' : undefined}
              title={t[contact.key]}
              subtitle={t[`${contact.key}Desc` as keyof typeof t] as string}
              right={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
                  <AppText variant="bodyStrong" color={urgent ? 'dangerText' : 'accent'} tabular>
                    {contact.number}
                  </AppText>
                  <Phone size={18} color={urgent ? c.danger : c.accent} />
                </View>
              }
              onPress={() => call(contact.number)}
              accessibilityHint={contact.number}
            />
          );
        })}
      </ListGroup>
      {info.emergencyNote && (
        <AppText variant="small" color="warningText" style={{ marginTop: space[4] }}>
          {t.emergencyGenericNote}
        </AppText>
      )}
    </Screen>
  );
}
