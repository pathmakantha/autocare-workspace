import { z } from 'zod';

/** Local or international, written with the usual spaces, dashes and brackets. */
export const phoneSchema = z.string().trim().max(32).regex(/^\+?[\d\s()-]+$/)
  .refine((value) => /^\d{9,15}$/.test(value.replace(/\D/g, '')));
