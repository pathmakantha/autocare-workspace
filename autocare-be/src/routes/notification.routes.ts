import { Router, type Response } from 'express';
import prisma from '../prisma';
import { asyncHandler } from '../middleware/asyncHandler';
import { escapeHtml } from '../utils/html';
import { unsubscribeUserId } from '../utils/unsubscribe';

const router = Router();

function page(res: Response, status: number, title: string, content: string) {
  return res.status(status).set({
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex, nofollow',
  }).type('html').send(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><body style="font-family:system-ui,sans-serif;color:#0b2239;max-width:34rem;margin:4rem auto;padding:0 1.25rem"><h1>${title}</h1>${content}</body></html>`);
}

router.get('/unsubscribe', (req, res) => {
  if (!unsubscribeUserId(req.query.token)) return page(res, 400, 'Invalid link', '<p>This reminder unsubscribe link is invalid.</p>');
  const action = escapeHtml(`/api/notifications/unsubscribe?token=${encodeURIComponent(String(req.query.token))}`);
  return page(res, 200, 'Unsubscribe from RiyaLog reminders',
    `<p>Confirm to stop receiving vehicle reminder emails.</p><form method="post" action="${action}"><button style="background:#2563eb;color:white;border:0;border-radius:.5rem;padding:.75rem 1rem">Unsubscribe</button></form>`);
});

router.post('/unsubscribe', asyncHandler(async (req, res) => {
  const id = unsubscribeUserId(req.query.token);
  if (!id) return page(res, 400, 'Invalid link', '<p>This reminder unsubscribe link is invalid.</p>');
  // Merge atomically so unrelated preference updates are retained.
  await prisma.$executeRaw`UPDATE "User"
    SET "preferences" = (CASE WHEN jsonb_typeof("preferences") = 'object' THEN "preferences" ELSE '{}'::jsonb END)
       || jsonb_build_object('emailReminders', FALSE), "updatedAt" = NOW()
    WHERE "id" = ${id}`;
  return page(res, 200, 'Unsubscribed', '<p>RiyaLog vehicle reminder emails are off. You can turn them back on in Profile → Notifications.</p>');
}));

export default router;
