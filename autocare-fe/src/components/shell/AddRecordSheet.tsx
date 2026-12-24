import { useVehicles } from '@/hooks/useVehicles';
import React from 'react';
import { View } from 'react-native';
import { Bell, FileText, Gauge, Wallet, Wrench } from 'lucide-react-native';
import { useUi } from '@/hooks/useUi';
import { ScanEntry, useAddRecord } from '@/scan/ScanEntry';
import { navigationRef } from '@/navigation/navigationRef';
import { Sheet } from '@/components/ui/Sheet';
import { ListRow } from '@/components/ui/ListRow';
import { EmptyState } from '@/components/ui/Feedback';
import { CarFront } from 'lucide-react-native';

/**
 * The floating "Add record" action: one entry point for everything a driver logs.
 * Picks the vehicle currently on screen when there is one.
 */
export function AddRecordSheet({
  visible,
  onClose,
  onUpdateMileage,
  contextVehicleId,
}: {
  visible: boolean;
  onClose: () => void;
  onUpdateMileage: () => void;
  contextVehicleId?: string;
}) {
  const t = useUi();
  const { pending } = useAddRecord();
  const vehicles = useVehicles();
  const vehicleId = contextVehicleId ?? vehicles[0]?.id;

  const go = (fn: () => void) => {
    onClose();
    // Let the sheet start closing before the next screen mounts.
    setTimeout(fn, 50);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={t.addRecordTitle} width={460}>
      {vehicles.length === 0 ? (
        <EmptyState
          icon={CarFront}
          title={t.noVehiclesTitle}
          body={t.noVehiclesBody}
          actionLabel={t.addVehicle}
          onAction={() => go(() => navigationRef.navigate('VehicleForm'))}
          compact
        />
      ) : (
        <View>
          {visible && process.env.EXPO_PUBLIC_PHOTO_SCAN !== 'off' && (
            <ScanEntry onPhoto={photo => {
              pending.current = photo;
              onClose();
              navigationRef.navigate('Scan', { vehicleId: contextVehicleId });
            }} />
          )}
          <ListRow
            icon={Wrench}
            title={t.addServiceRecord}
            subtitle={t.addServiceSub}
            chevron
            divider
            onPress={() => go(() => navigationRef.navigate('ServiceForm', { vehicleId }))}
          />
          <ListRow
            icon={Wallet}
            title={t.addExpense}
            subtitle={t.addExpenseSub}
            chevron
            divider
            onPress={() => go(() => navigationRef.navigate('ExpenseForm', { vehicleId }))}
          />
          <ListRow
            icon={Gauge}
            title={t.updateMileage}
            subtitle={t.updateMileageSub}
            chevron
            divider
            onPress={() => go(onUpdateMileage)}
          />
          <ListRow
            icon={Bell}
            title={t.createReminder}
            subtitle={t.createReminderSub}
            chevron
            divider
            onPress={() => go(() => navigationRef.navigate('ReminderForm', { vehicleId }))}
          />
          {vehicleId && (
            <ListRow
              icon={FileText}
              title={t.uploadDocument}
              subtitle={t.documentsWalletSub}
              chevron
              onPress={() => go(() => navigationRef.navigate('AddDocument', { vehicleId }))}
            />
          )}
        </View>
      )}
    </Sheet>
  );
}
