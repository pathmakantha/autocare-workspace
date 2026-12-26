/** Same rule as autocare-be/src/utils/phone.ts. */
export const validPhone = (value: string) => /^\+?[\d\s()-]+$/.test(value.trim()) && /^\d{9,15}$/.test(value.replace(/\D/g, ''));
