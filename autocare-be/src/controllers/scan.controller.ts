import { createHash } from 'crypto';
import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma';
import { boundedString, optionalText, parseDataUri } from '../utils/validation';
import { vehiclePlan } from '../utils/vehiclePlan';
import { ApiError } from '../middleware/error.middleware';
import { recordSchema } from './maintenance.controller';
import { serialize } from './vehicle.controller';

const day = z
  .string()
  .regex(/^\d{4}-\d\d-\d\d$/)
  .refine((s) => {
    const d = new Date(s);
    return (
      Number.isFinite(d.getTime()) &&
      d.getUTCFullYear() >= 1900 &&
      d.getUTCFullYear() <= 2200 &&
      d.toISOString().slice(0, 10) === s
    );
  });
const km = z.number().int().min(0).max(10_000_000);
const base = { requestId: z.string().uuid(), registration: boundedString(24) };
const photo = z.string().refine((s) => {
  const parsed = parseDataUri(s);
  return (
    parsed?.mimeType === 'image/jpeg' && parsed.byteLength <= 2_900_000 && s.startsWith('data:image/jpeg;base64,/9j/')
  );
});
const metadata = { expiry: day, issuer: optionalText(120), referenceNumber: optionalText(80) };
const reviewedRecord = recordSchema
  .extend({
    serviceDate: day,
    categories: recordSchema.shape.categories.unwrap().min(1),
  })
  .strict();

export const scanSchema = z
  .discriminatedUnion('kind', [
    z.object({ ...base, kind: z.literal('meter'), mileage: km, expectedMileage: km }).strict(),
    z
      .object({
        ...base,
        kind: z.literal('service'),
        record: reviewedRecord,
        photo: photo.optional(),
        expectedMileage: km.optional(),
        allowDuplicate: z.boolean(),
      })
      .strict(),
    z.object({ ...base, kind: z.literal('receipt'), photo }).strict(),
    z
      .object({
        ...base,
        ...metadata,
        kind: z.literal('licence'),
        photo: photo.optional(),
        expectedExpiry: day.nullable().optional(),
        override: z.boolean(),
      })
      .strict(),
    z
      .object({
        ...base,
        ...metadata,
        kind: z.literal('driver'),
        photo: photo.optional(),
        reminderTitle: boundedString(80).optional(),
      })
      .strict(),
  ])
  .superRefine((d, ctx) => {
    const invalid = (message: string) => ctx.addIssue({ code: 'custom', message });
    if (d.kind === 'driver' && !d.photo && !d.reminderTitle) invalid('Choose a document or reminder');
    if (d.kind === 'licence' && !d.photo && d.expectedExpiry === undefined) invalid('Choose a date or document');
    if (d.kind === 'service' && d.record.serviceDate > today()) invalid('Future service date');
    if (
      (d.kind === 'meter' || d.kind === 'service') &&
      d.expectedMileage !== undefined &&
      (d.kind === 'meter' ? d.mileage : d.record.mileage) <= d.expectedMileage
    )
      invalid('Mileage must increase');
  });

// Match the Colombo calendar used by the reminder job.
function today() {
  return new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
}
const iso = (date: Date | null) => date?.toISOString().slice(0, 10) ?? null;

// One transaction for exactly the reviewed effects. An absent expected value means
// "do not change this field". Null means the reviewed expiry was unset.
export async function confirmScan(req: Request, res: Response) {
  const userId = req.userId!;
  const vehicleId = req.params.id;
  const parsed = scanSchema.safeParse(req.body);
  if (!parsed.success) throw new ApiError(400, 'Check the scan details and image');
  const d = parsed.data;
  const digest = createHash('sha256')
    .update(JSON.stringify([vehicleId, d]))
    .digest('hex');
  const result = await prisma.$transaction(async (tx) => {
    // Serialize competing retries and duplicate checks for this vehicle.
    const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Vehicle"
      WHERE id = ${vehicleId} AND "userId" = ${userId} FOR UPDATE`;
    if (!rows.length) throw new ApiError(404, 'Vehicle not found');
    if (!(await vehiclePlan(userId, tx)).unlocked.includes(vehicleId)) throw new ApiError(403, 'Vehicle locked');
    let vehicle = await tx.vehicle.findUniqueOrThrow({ where: { id: vehicleId } });
    const key = { requestId: d.requestId, userId };
    let saved = await tx.scanConfirmation.findUnique({ where: { userId_requestId: key } });
    if (saved && saved.digest !== digest) throw new ApiError(409, 'Request already used');
    if (!saved) {
      const stale = () => {
        throw new ApiError(409, 'Vehicle changed. Review again.');
      };
      if (vehicle.registrationNumber !== d.registration) stale();
      if ((d.kind === 'meter' || d.kind === 'service') && d.expectedMileage !== undefined) {
        if (vehicle.mileage !== d.expectedMileage) stale();
        vehicle = await tx.vehicle.update({
          where: { id: vehicleId },
          data: {
            mileage: d.kind === 'meter' ? d.mileage : d.record.mileage,
          },
        });
      }
      if (d.kind === 'licence' && d.expectedExpiry !== undefined) {
        if (iso(vehicle.licenseExpiry) !== d.expectedExpiry || d.expiry === d.expectedExpiry) stale();
        if (!d.override && (d.expiry < today() || d.expiry < (d.expectedExpiry ?? ''))) stale();
        vehicle = await tx.vehicle.update({ where: { id: vehicleId }, data: { licenseExpiry: new Date(d.expiry) } });
      }
      let recordId, documentId, reminderId;
      if (d.kind === 'service') {
        const { mileage, cost } = d.record;
        const serviceDate = new Date(d.record.serviceDate);
        if (
          !d.allowDuplicate &&
          (await tx.maintenanceRecord.findFirst({ where: { vehicleId, mileage, cost, serviceDate } }))
        ) {
          throw new ApiError(409, 'Duplicate service');
        }
        const record = await tx.maintenanceRecord.create({ data: { ...d.record, serviceDate, vehicleId } });
        recordId = record.id;
      }
      if (d.kind !== 'meter' && d.photo) {
        const info =
          d.kind === 'licence' || d.kind === 'driver'
            ? {
                extractedExpiry: new Date(d.expiry),
                extractedIssuer: d.issuer,
                referenceNumber: d.referenceNumber,
              }
            : {};
        const document = await tx.document.create({
          data: {
            vehicleId,
            userId,
            recordId,
            ...info,
            mimeType: 'image/jpeg',
            fileData: d.photo,
            type: d.kind === 'licence' ? 'LICENSE' : d.kind === 'driver' ? 'DRIVING_LICENCE' : 'RECEIPT',
          },
          select: { id: true },
        });
        documentId = document.id;
      }
      if (d.kind === 'driver' && d.reminderTitle) {
        const reminder = await tx.reminder.create({
          data: {
            vehicleId,
            userId,
            title: d.reminderTitle,
            triggerType: 'DATE',
            dueDate: new Date(d.expiry),
          },
        });
        reminderId = reminder.id;
      }
      saved = await tx.scanConfirmation.create({
        data: { ...key, vehicleId, digest, recordId, documentId, reminderId },
      });
    }
    // Replays return current rows so an intervening edit or deletion isn't undone in the app.
    const record =
      saved.recordId && (await tx.maintenanceRecord.findFirst({ where: { id: saved.recordId, vehicleId } }));
    const document =
      saved.documentId &&
      (await tx.document.findFirst({
        where: { id: saved.documentId, vehicleId },
        select: {
          id: true,
          vehicleId: true,
          type: true,
          mimeType: true,
          extractedExpiry: true,
          extractedIssuer: true,
          referenceNumber: true,
          notes: true,
          recordId: true,
          createdAt: true,
        },
      }));
    const reminder = saved.reminderId && (await tx.reminder.findFirst({ where: { id: saved.reminderId, vehicleId } }));
    return {
      vehicle: serialize(vehicle),
      record: record ? { ...record, serviceDate: iso(record.serviceDate) } : undefined,
      document: document ? { ...document, extractedExpiry: iso(document.extractedExpiry) } : undefined,
      reminder: reminder ? { ...reminder, dueDate: iso(reminder.dueDate) } : undefined,
    };
  });
  res.json(result);
}
