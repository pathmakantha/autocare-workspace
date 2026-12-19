import { useVehicles } from '@/hooks/useVehicles';
import React, { useEffect, useState } from 'react';
import { useUi } from '@/hooks/useUi';
import { useAppSelector } from '@/redux/hooks';
import { fmt } from '@/i18n/ui';
import { formatKm } from '@/utils/format';
import { vehicleDisplayName } from '@/utils/vehicle';
import { errorMessage, useDataActions } from '@/data/useDataActions';
import { Sheet } from '@/components/ui/Sheet';
import { TextField } from '@/components/ui/TextField';
import { SelectField } from '@/components/ui/SelectField';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';

/** Quick odometer update — reachable from the FAB and from vehicle details. */
export function MileageSheet({ visible, onClose, vehicleId }: { visible: boolean; onClose: () => void; vehicleId?: string }) {
  const t = useUi();
  const toast = useToast();
  const actions = useDataActions();
  const vehicles = useVehicles();
  const [selected, setSelected] = useState<string | null>(vehicleId ?? vehicles[0]?.id ?? null);
  const [reading, setReading] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const vehicle = vehicles.find((v) => v.id === selected);

  useEffect(() => {
    if (visible) {
      setSelected(vehicleId ?? vehicles[0]?.id ?? null);
      setReading('');
      setError(null);
    }
  }, [visible, vehicleId, vehicles]);

  const save = async () => {
    if (!vehicle) return;
    const km = parseInt(reading.replace(/[^\d]/g, ''), 10);
    if (!Number.isFinite(km) || km < vehicle.mileage || km > 10_000_000) {
      setError(fmt(t.mileageMustIncrease, { min: formatKm(vehicle.mileage, t) }));
      return;
    }
    setSaving(true);
    try {
      await actions.updateMileage(vehicle, km);
      toast(t.mileageUpdated);
      onClose();
    } catch (e) {
      setError(errorMessage(e, t.authFailed));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t.updateMileage}
      subtitle={t.updateMileageSub}
      width={440}
      footer={<Button label={t.saveReading} onPress={save} loading={saving} disabled={!vehicle} />}
    >
      {vehicles.length > 1 && (
        <SelectField
          label={t.vehicle}
          value={selected}
          onChange={setSelected}
          options={vehicles.map((v) => ({ value: v.id, label: `${vehicleDisplayName(v)} · ${v.registrationNumber}` }))}
        />
      )}
      <TextField
        label={t.mileageKm}
        value={reading}
        onChangeText={(v) => {
          setReading(v.replace(/[^\d]/g, ''));
          setError(null);
        }}
        keyboardType="number-pad"
        placeholder={vehicle ? String(vehicle.mileage) : ''}
        hint={vehicle ? `${t.currentMileage}: ${formatKm(vehicle.mileage, t)}` : undefined}
        error={error}
        suffix={t.km}
        autoFocus
        onSubmitEditing={save}
        returnKeyType="done"
      />
    </Sheet>
  );
}
