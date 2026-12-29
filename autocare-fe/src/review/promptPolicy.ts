// When the Home screen may invite someone to rate the app or send feedback.
// Kept free of app imports so it can be tested on its own.

const DAY_MS = 86_400_000;
export const MIN_ACTIONS = 3;
export const COOLDOWN_DAYS = 90;
export const MAX_PROMPTS = 3;

export interface PromptState {
  /** Vehicles and service records saved since the prompt was last shown. */
  actions: number;
  shownCount: number;
  lastShownAt: number | null;
  /** The person used the prompt once, so it never comes back. */
  finished: boolean;
}

const EMPTY: PromptState = { actions: 0, shownCount: 0, lastShownAt: null, finished: false };

export function isDue(s: PromptState, now: number) {
  return (
    !s.finished &&
    s.actions >= MIN_ACTIONS &&
    s.shownCount < MAX_PROMPTS &&
    (s.lastShownAt === null || now - s.lastShownAt >= COOLDOWN_DAYS * DAY_MS)
  );
}

function parse(raw: string | null): PromptState {
  try {
    const v = JSON.parse(raw ?? '{}') ?? {};
    const count = (n: unknown) => (Number.isInteger(n) && (n as number) > 0 ? (n as number) : 0);
    return {
      actions: count(v.actions),
      shownCount: count(v.shownCount),
      lastShownAt: Number.isFinite(v.lastShownAt) ? v.lastShownAt : null,
      finished: v.finished === true,
    };
  } catch {
    return EMPTY;
  }
}

export function createReviewPrompt(
  adapter: { read(): Promise<string | null>; write(value: string): Promise<void> },
  now: () => number = Date.now
) {
  let state: PromptState | null = null;
  let ready = false;
  let shown = false;
  let tail: Promise<void> = Promise.resolve();
  const listeners = new Set<() => void>();

  function setReady(value: boolean) {
    if (ready === value) return;
    ready = value;
    listeners.forEach((listener) => listener());
  }

  // One update at a time, so quick saves are all counted. Storage failures are ignored:
  // without a readable history the prompt stays hidden rather than risk nagging.
  function update(change: (s: PromptState) => PromptState) {
    tail = tail
      .then(async () => {
        state = change(state ?? parse(await adapter.read()));
        await adapter.write(JSON.stringify(state));
        if (!shown && isDue(state, now())) setReady(true);
      })
      .catch(() => {});
    return tail;
  }

  function close(finished: boolean) {
    setReady(false);
    shown = false;
    return update((s) => ({ ...s, actions: 0, finished: s.finished || finished }));
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    isReady: () => ready,
    /** Call after a new vehicle or service record is saved. */
    recordAction: () => update((s) => ({ ...s, actions: s.actions + 1 })),
    /** Counts one appearance, however often Home is reopened before it is closed. */
    markShown() {
      if (shown || !ready) return tail;
      shown = true;
      return update((s) => ({ ...s, actions: 0, shownCount: s.shownCount + 1, lastShownAt: now() }));
    },
    dismiss: () => close(false),
    finish: () => close(true),
  };
}
