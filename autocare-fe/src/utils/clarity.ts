export type ClarityEvent = 'plan_chosen' | 'checkout_opened' | 'checkout_closed';

/** Microsoft Clarity runs only in the web build. The phone apps send nothing. */
export function recordPlanScreen(): () => void { return () => {}; }
export function clarityEvent(_name: ClarityEvent): void {}
