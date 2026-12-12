import { z } from 'zod';

/**
 * Running costs, kept in the ADMIN_SPENDINGS environment variable (not in this public
 * repo) as JSON, for example:
 *   [{"name":"riyalog.com domain","amount":12,"currency":"USD","period":"year"},
 *    {"name":"Apple Developer","amount":99,"currency":"USD","period":"year"},
 *    {"name":"Vercel","amount":0,"currency":"USD","period":"month"}]
 * Each entry is also shown as a monthly figure so the total is comparable.
 */
const entry = z.object({
  name: z.string().min(1).max(80),
  amount: z.number().nonnegative(),
  currency: z.string().min(3).max(3).transform((c) => c.toUpperCase()),
  period: z.enum(['month', 'year', 'once']),
  note: z.string().max(200).optional(),
});

export type Spending = z.infer<typeof entry> & { monthly: number };

export function spendings(): { items: Spending[]; error?: string } {
  const raw = process.env.ADMIN_SPENDINGS;
  if (!raw) return { items: [] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { items: [], error: 'ADMIN_SPENDINGS is not valid JSON' };
  }
  const result = z.array(entry).max(100).safeParse(parsed);
  if (!result.success) return { items: [], error: 'ADMIN_SPENDINGS entries need name, amount, currency and period' };
  return {
    items: result.data.map((s) => ({ ...s, monthly: s.period === 'month' ? s.amount : s.period === 'year' ? Math.round((s.amount / 12) * 100) / 100 : 0 })),
  };
}
