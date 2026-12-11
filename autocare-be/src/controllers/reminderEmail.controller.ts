import { timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import prisma from '../prisma';
import { isMailConfigured, sendMail } from '../utils/mailer';
import { escapeHtml } from '../utils/html';
import { unsubscribeUrl } from '../utils/unsubscribe';
import { hasPro } from '../utils/vehiclePlan';

const appUrl = 'https://riyalog.com/app';
const dueLabel = (days: number) => days === 0 ? 'Due today' : `Due in ${days} ${days === 1 ? 'day' : 'days'}`;

const DAY_MS = 86_400_000;
const timings = [[30, 'thirtyDays'], [14, 'fourteenDays'], [7, 'sevenDays'], [1, 'oneDay']] as const;
const dateFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit' });

export async function sendReminderEmails(req: Request, res: Response) {
  const secret = process.env.CRON_SECRET;
  const actual = Buffer.from(req.get('Authorization') ?? '');
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  if (!isMailConfigured) return res.status(503).json({ message: 'Email delivery is unavailable' });

  const day = dateFormatter.format(new Date());
  const today = Date.parse(day);
  const daysUntil = (date: Date) => Math.round((Date.parse(date.toISOString().slice(0, 10)) - today) / DAY_MS);
  const where = { preferences: { path: ['emailReminders'], equals: true } };
  let cursor: string | undefined;
  let sent = 0;
  let failed = 0;

  while (true) {
    const users = await prisma.user.findMany({
      where,
      orderBy: { id: 'asc' },
      take: 50,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: {
        id: true, email: true, preferences: true, proUntil: true,
        vehicles: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select: { id: true, name: true, licenseExpiry: true, insuranceExpiry: true, emissionTestExpiry: true, serviceReminderDate: true } },
        reminders: { where: { completedAt: null }, select: { title: true, vehicleId: true, dueDate: true, triggerType: true, notifyDaysBefore: true, vehicle: { select: { name: true } } } },
      },
    });
    if (!users.length) break;
    cursor = users[users.length - 1].id;
    for (const user of users) {
      const prefs = user.preferences as Record<string, unknown>;
      const pro = hasPro(user.proUntil);
      const primary = user.vehicles.find((vehicle) => vehicle.id === prefs.primaryVehicleId) ?? user.vehicles[0];
      const items: { label: string; days: number }[] = [];
      for (const vehicle of user.vehicles) {
        if (!pro && vehicle.id !== primary?.id) continue;
        const renewals = [
          ['Revenue licence', vehicle.licenseExpiry], ['Insurance', vehicle.insuranceExpiry],
          ['Emission test', vehicle.emissionTestExpiry], ['Scheduled service', vehicle.serviceReminderDate],
        ] as const;
        for (const [label, date] of renewals) {
          if (!date) continue;
          const remaining = daysUntil(date);
          if (remaining === 0 || timings.some(([days, key]) => remaining === days && prefs[key] !== false)) {
            items.push({ label: `${vehicle.name}: ${label}`, days: remaining });
          }
        }
      }
      for (const reminder of user.reminders) {
        if (!pro && reminder.vehicleId !== primary?.id) continue;
        if (reminder.triggerType === 'MILEAGE' || !reminder.dueDate) continue;
        const days = daysUntil(reminder.dueDate);
        if (days === 0 || days === reminder.notifyDaysBefore) {
          items.push({ label: `${reminder.vehicle.name}: ${reminder.title}`, days });
        }
      }
      if (!items.length) continue;
      const claim = { userId: user.id, day };
      const { count } = await prisma.reminderEmailDelivery.createMany({ data: [claim], skipDuplicates: true });
      if (!count) continue;
      try {
        const unsubscribe = unsubscribeUrl(user.id);
        const lines = items.map(({ label, days }) => `• ${label} — ${dueLabel(days)}`);
        const list = items.map(({ label, days }) => `<li style="margin:0 0 14px"><strong>${escapeHtml(label)}</strong><br><span style="color:#475569">${dueLabel(days)}</span></li>`).join('');
        const result = await sendMail({
          to: user.email,
          subject: 'RiyaLog vehicle reminders',
          headers: {
            'List-Unsubscribe': `<${unsubscribe}>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
          },
          text: ['These vehicles need your attention:', '', ...lines, '', `Open RiyaLog: ${appUrl}`, '', `Unsubscribe: ${unsubscribe}`].join('\n'),
          html: `<div style="font-family:system-ui,sans-serif;color:#0b2239;max-width:36rem;margin:auto;padding:24px">
            <h1 style="font-size:24px">Vehicle reminders</h1><ul style="padding-left:20px">${list}</ul>
            <p><a href="${appUrl}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">Open RiyaLog</a></p>
            <p style="font-size:13px"><a href="${escapeHtml(unsubscribe)}">Unsubscribe from reminder emails</a></p>
          </div>`,
        });
        if (!result.delivered) throw new Error('Email delivery unavailable');
        sent++;
      } catch {
        await prisma.reminderEmailDelivery.deleteMany({ where: claim });
        failed++;
      }
    }
  }
  await prisma.reminderEmailDelivery.deleteMany({ where: { day: { lt: new Date(today - 30 * DAY_MS).toISOString().slice(0, 10) } } });
  return res.status(failed ? 502 : 200).json({ sent, failed });
}
