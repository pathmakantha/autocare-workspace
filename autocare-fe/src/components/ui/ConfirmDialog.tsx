import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { View } from 'react-native';
import { useUi } from '@/hooks/useUi';
import { space } from '@/design/tokens';
import { AppText } from './AppText';
import { Button } from './Button';
import { Sheet } from './Sheet';

interface ConfirmOptions {
  title: string;
  body?: string;
  confirmLabel?: string;
  destructive?: boolean;
}

const ConfirmContext = createContext<(o: ConfirmOptions) => Promise<boolean>>(async () => false);

/** `await confirm({ title, body, destructive: true })` resolves true only on an explicit yes. */
export function useConfirm() {
  return useContext(ConfirmContext);
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const t = useUi();
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);

  const confirm = useCallback((o: ConfirmOptions) => {
    setOpts(o);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const finish = (v: boolean) => {
    resolver.current?.(v);
    resolver.current = null;
    setOpts(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Sheet
        visible={!!opts}
        onClose={() => finish(false)}
        title={opts?.title ?? ''}
        width={420}
        footer={
          <View style={{ gap: space[2] }}>
            <Button
              label={opts?.confirmLabel ?? t.confirm}
              variant={opts?.destructive ? 'danger' : 'primary'}
              onPress={() => finish(true)}
            />
            <Button label={t.cancel} variant="secondary" onPress={() => finish(false)} />
          </View>
        }
      >
        {opts?.body ? (
          <AppText variant="body" color="textMuted">
            {opts.body}
          </AppText>
        ) : null}
      </Sheet>
    </ConfirmContext.Provider>
  );
}
