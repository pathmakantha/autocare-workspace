import type { ClarityEvent } from './clarity';

// The authenticated app must not transmit session analytics.
export function recordPlanScreen(): () => void { return () => {}; }
export function clarityEvent(_name: ClarityEvent): void {}
