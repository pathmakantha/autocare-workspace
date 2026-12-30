// Serialize reads, writes and resets across guest sessions. Only acknowledge a
// snapshot after the storage adapter commits it. An unchanged failed save can retry.
export function createGuestStorage(adapter: {
  read(): Promise<string | null>;
  write(value: string): Promise<void>;
  remove(): Promise<void>;
}) {
  let tail = Promise.resolve();
  let desired: string | null = null;
  let committed: string | null = null;
  let failed = false;
  const listeners = new Set<() => void>();

  function setFailed(value: boolean) {
    if (failed === value) return;
    failed = value;
    listeners.forEach(listener => listener());
  }

  function enqueue<T>(action: () => Promise<T>): Promise<T> {
    const result = tail.then(action);
    tail = result.then(() => {}, () => {});
    return result;
  }

  function write(value: string) {
    return enqueue(async () => {
      if (desired !== value) return;
      try {
        if (committed !== value) await adapter.write(value);
        committed = value;
        setFailed(false);
      } catch {
        setFailed(true);
      }
    });
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    hasFailed: () => failed,
    async read() {
      return enqueue(async () => {
        const value = await adapter.read();
        if (value !== null) {
          const parsed = JSON.parse(value);
          if (!parsed || !Array.isArray(parsed.vehicles) ||
              ['records', 'documents', 'reminders', 'expenses'].some(key => parsed[key] !== undefined && !Array.isArray(parsed[key]))) {
            throw new Error('Invalid saved garage');
          }
        }
        committed = desired = value;
        setFailed(false);
        return value;
      });
    },
    save(value: string) {
      if (desired === value) return tail;
      desired = value;
      return write(value);
    },
    retry() {
      return desired === null ? tail : write(desired);
    },
    async flush() {
      let pending;
      do {
        pending = tail;
        await pending;
      } while (pending !== tail);
      return !failed;
    },
    remove() {
      return enqueue(async () => {
        await adapter.remove();
        desired = committed = null;
        setFailed(false);
      });
    },
  };
}
