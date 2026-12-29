import type { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma';

const PAGE = 20;
const query = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  rating: z.coerce.number().int().min(1).max(5).optional(),
});

/** GET /api/admin/feedback — app feedback, newest first. `ratings` counts all of it, whatever the filter. */
export async function listFeedback(req: Request, res: Response) {
  const parsed = query.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid filters' });
  const { page, rating } = parsed.data;
  const where = rating ? { rating } : {};
  const [rows, total, groups] = await Promise.all([
    prisma.appFeedback.findMany({
      where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * PAGE, take: PAGE,
      // Guests were told that no name is sent, so for them `user` is null.
      include: { user: { select: { id: true, name: true, email: true } } },
    }),
    prisma.appFeedback.count({ where }),
    prisma.appFeedback.groupBy({ by: ['rating'], _count: { _all: true } }),
  ]);
  const ratings = [1, 2, 3, 4, 5].map((stars) => ({ stars, count: groups.find((g) => g.rating === stars)?._count._all ?? 0 }));
  const all = ratings.reduce((sum, r) => sum + r.count, 0);
  res.json({
    total, page, pageSize: PAGE, ratings, all,
    average: all ? ratings.reduce((sum, r) => sum + r.stars * r.count, 0) / all : null,
    items: rows.map(({ userId: _userId, ...row }) => row),
  });
}
