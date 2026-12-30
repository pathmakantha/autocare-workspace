import { useEffect } from 'react';
import { Asset } from 'expo-asset';
import type { ScanOutput } from './recognize';

export function Reader({ image, onResult }: { image: string; onResult: (result: ScanOutput) => void }) {
  useEffect(() => {
    const controller = new AbortController();
    let worker: Worker | undefined;
    let url: string | undefined;
    const fail = () => {
      if (!controller.signal.aborted) onResult({ error: true });
    };
    async function start() {
      const asset = Asset.fromModule(require('../../assets/ocr/reader.html'));
      const response = await fetch(asset.uri, { signal: controller.signal });
      if (!response.ok) throw Error();
      const html = await response.text();
      const program = html.split('<script>')[1]?.split('</script>')[0];
      if (!program || !program.includes('function runScan(')) throw Error();
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(new Blob([program], { type: 'text/javascript' }));
      worker = new Worker(url);
      worker.onmessage = (e) => {
        if (!controller.signal.aborted) onResult(e.data);
      };
      worker.onerror = fail;
      worker.postMessage(image);
    }
    start().catch(fail);
    return () => {
      controller.abort();
      worker?.terminate();
      if (url) URL.revokeObjectURL(url);
    };
  }, [image, onResult]);
  return null;
}
