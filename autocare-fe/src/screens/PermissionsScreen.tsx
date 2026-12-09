import React from 'react';
import { Switch } from 'react-native';
import { Bell, Camera, FolderOpen, MapPin } from 'lucide-react-native';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { PermissionKey, togglePermission } from '@/redux/slices/settingsSlice';
import { useTheme } from '@/hooks/useTheme';
import { useTranslation } from '@/hooks/useTranslation';
import { useUi } from '@/hooks/useUi';
import { Screen } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { ListGroup, ListRow } from '@/components/ui/ListRow';
import { space } from '@/design/tokens';

/** In-app preferences for what AutoCare may use. The OS still asks for its own permission. */
export default function PermissionsScreen() {
  const dispatch = useAppDispatch();
  const { c } = useTheme();
  const t = useTranslation();
  const ui = useUi();
  const permissions = useAppSelector((s) => s.settings.permissions);

  const rows: { key: PermissionKey; label: string; desc: string; icon: typeof Bell }[] = [
    { key: 'notifications', label: t.permNotif, desc: t.permNotifDesc, icon: Bell },
    { key: 'location', label: t.permLocation, desc: t.permLocationDesc, icon: MapPin },
    { key: 'camera', label: t.permCamera, desc: t.permCameraDesc, icon: Camera },
    { key: 'storage', label: t.permStorage, desc: t.permStorageDesc, icon: FolderOpen },
  ];

  return (
    <Screen back narrow title={t.appPermissions} crumbs={[ui.profileTitle, t.appPermissions]}>
      <AppText variant="body" color="textMuted" style={{ marginBottom: space[5] }}>
        {t.permNote}
      </AppText>
      <ListGroup>
        {rows.map((row) => {
          const on = permissions[row.key];
          return (
            <ListRow
              key={row.key}
              icon={row.icon}
              title={row.label}
              subtitle={row.desc}
              right={
                <Switch
                  value={on}
                  onValueChange={() => {
                    dispatch(togglePermission(row.key));
                  }}
                  accessibilityLabel={`${row.label}, ${on ? t.allowed : t.denied}`}
                  trackColor={{ true: c.accent, false: c.borderStrong }}
                  thumbColor="#FFFFFF"
                  {...({ activeThumbColor: '#FFFFFF' } as object)}
                />
              }
            />
          );
        })}
      </ListGroup>
    </Screen>
  );
}
