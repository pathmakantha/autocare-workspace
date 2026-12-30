import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system';
import type { ScanOutput } from './recognize';

// Hermes doesn't have to execute WASM. Use a disposable, network-isolated WebView
// with the same packaged model and reader as the web worker.
export function Reader({ image, onResult }: { image: string; onResult: (result: ScanOutput) => void }) {
  const [source, setSource] = useState<{ html: string }>();
  const view = useRef<WebView>(null);
  const started = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    let active = true;
    mounted.current = true;
    async function load() {
      const asset = await Asset.fromModule(require('../../assets/ocr/reader.html')).downloadAsync();
      if (!asset.localUri) throw Error();
      const html = await FileSystem.readAsStringAsync(asset.localUri);
      if (active) setSource({ html });
    }
    load().catch(() => {
      if (active) onResult({ error: true });
    });
    return () => {
      active = false;
      mounted.current = false;
    };
  }, [onResult]);
  if (!source) return null;
  const fail = () => {
    if (mounted.current) onResult({ error: true });
  };
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', height: 1, width: 1, overflow: 'hidden', opacity: 0 }}
    >
      <WebView
        ref={view}
        source={source}
        originWhitelist={['*']}
        allowFileAccess={false}
        onShouldStartLoadWithRequest={(r) => r.url === 'about:blank' || r.url.startsWith('data:text/html')}
        onLoad={() => {
          if (started.current) return;
          started.current = true;
          // Keep individual bridge messages small, even for a full page.
          for (let i = 0; i < image.length; i += 64000) {
            view.current?.injectJavaScript(
              `window.jpeg=(window.jpeg||'')+${JSON.stringify(image.slice(i, i + 64000))};true;`
            );
          }
          view.current?.injectJavaScript('runScan(window.jpeg);true;');
        }}
        onError={fail}
        onContentProcessDidTerminate={fail}
        onRenderProcessGone={fail}
        onMessage={(e) => {
          try {
            if (mounted.current) onResult(JSON.parse(e.nativeEvent.data));
          } catch {
            fail();
          }
        }}
      />
    </View>
  );
}
