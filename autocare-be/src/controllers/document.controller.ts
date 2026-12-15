import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma';
import { attachmentEntitlements, attachmentPolicy } from '../utils/attachmentPolicy';
import { extractDocumentFields, DocumentType } from '../utils/ocr';
import {
  documentMimeSchema,
  optionalIsoDate,
  optionalText,
  parseDataUri,
  toDate,
} from '../utils/validation';

// DRIVING_LICENCE is the owner's licence (no vehicle expiry field); RECEIPT is a service
// receipt, optionally linked to the service record it belongs to via recordId.
const DOCUMENT_TYPES = ['INSURANCE', 'LICENSE', 'REGISTRATION', 'EMISSION', 'DRIVING_LICENCE', 'RECEIPT', 'OTHER'] as const;

// Maps a document type onto the matching expiry field already on Vehicle, so a saved
// document's expiry date keeps the existing status-badge/reminders system in sync
// without duplicating that logic. REGISTRATION and OTHER have no matching field —
// they're reference-only documents.
//
// This is a fixed map rather than a computed field name on purpose: the value is used
// as a Prisma update key, and deriving it from request input would let a caller write
// to any column on Vehicle.
const VEHICLE_EXPIRY_FIELD: Partial<Record<(typeof DOCUMENT_TYPES)[number], string>> = {
  INSURANCE: 'insuranceExpiry',
  LICENSE: 'licenseExpiry',
  EMISSION: 'emissionTestExpiry',
};

const createSchema = z.object({
  type: z.enum(DOCUMENT_TYPES),
  // Length and content are checked properly by parseDataUri below; this only keeps
  // obviously wrong shapes from getting that far.
  fileData: z.string().min(1).startsWith('data:', 'fileData must be a data URI'),
  mimeType: documentMimeSchema,
  fileName: z.string().max(255).optional().nullable(),
  // The user can also fill these in by hand on the review screen, ahead of (or instead of)
  // whatever the OCR step comes back with.
  expiry: optionalIsoDate,
  issuer: optionalText(120),
  referenceNumber: optionalText(80),
  notes: optionalText(2000),
  recordId: z.string().uuid().optional().nullable(),
  attachmentGroupId: z.string().uuid().optional().nullable(),
});

const updateSchema = createSchema.partial().omit({ fileData: true, mimeType: true, recordId: true, attachmentGroupId: true, fileName: true });

function serialize(doc: any) {
  const fmt = (d: Date | null) => (d ? d.toISOString().split('T')[0] : null);
  return { ...doc, extractedExpiry: fmt(doc.extractedExpiry) };
}

async function assertOwnsVehicle(vehicleId: string, userId?: string) {
  // userId comes from the verified token, never from the request, so a vehicle id
  // belonging to another account simply doesn't match and reads as "not found".
  if (!userId) return null;
  return prisma.vehicle.findFirst({ where: { id: vehicleId, userId } });
}

export async function listDocuments(req: Request, res: Response) {
  const vehicle = await assertOwnsVehicle(req.params.vehicleId, req.userId);
  if (!vehicle) return res.status(404).json({ message: 'Vehicle not found' });

  const documents = await prisma.document.findMany({
    where: { vehicleId: vehicle.id },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      type: true,
      mimeType: true,
      fileName: true,
      extractedExpiry: true,
      extractedIssuer: true,
      referenceNumber: true,
      recordId: true,
      attachmentGroupId: true,
      notes: true,
      createdAt: true,
      vehicleId: true,
      // fileData is intentionally excluded from the list response — it can be large
      // (a base64 image) and the vault screen only needs it when viewing one document.
    },
  });
  res.set('Cache-Control', 'private, no-store').json({ documents: documents.map(serialize) });
}

export async function getDocument(req: Request, res: Response) {
  const vehicle = await assertOwnsVehicle(req.params.vehicleId, req.userId);
  if (!vehicle) return res.status(404).json({ message: 'Vehicle not found' });

  const document = await prisma.document.findFirst({
    where: { id: req.params.documentId, vehicleId: vehicle.id },
  });
  if (!document) return res.status(404).json({ message: 'Document not found' });
  res.set('Cache-Control', 'private, no-store').json({ document: serialize(document) });
}

export async function createDocument(req: Request, res: Response) {
  const vehicle = await assertOwnsVehicle(req.params.vehicleId, req.userId);
  if (!vehicle) return res.status(404).json({ message: 'Vehicle not found' });

  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid input' });
  }
  const d = parsed.data;

  // The bytes are stored and later handed back to a client to render, so the payload
  // is validated rather than trusted: allowlisted image/PDF types only, well-formed
  // base64, and a hard size cap. An SVG or HTML "image" would be stored XSS in the
  // web build, and an unbounded body is free storage cost.
  const payload = parseDataUri(d.fileData);
  if (!payload) {
    return res.status(400).json({
      message: 'Unsupported or oversized file. Use a JPEG, PNG, WEBP, HEIC, or PDF under 8 MB.',
    });
  }
  // The declared mimeType must agree with the one inside the data URI, so a caller
  // can't store a payload of one type labelled as another.
  if (payload.mimeType !== d.mimeType) {
    return res.status(400).json({ message: 'File type does not match the declared mimeType' });
  }

  // Run the (currently stubbed) OCR step, then let anything the user already typed on the
  // review screen take priority over what it comes back with.
  const extracted = await extractDocumentFields(d.fileData, d.type as DocumentType);
  const finalExpiry = d.expiry ?? extracted.expiry ?? null;
  const finalIssuer = d.issuer ?? extracted.issuer ?? null;
  const finalReference = d.referenceNumber ?? extracted.referenceNumber ?? null;

  if (d.recordId && d.attachmentGroupId) {
    return res.status(400).json({ message: 'A file cannot belong to a service and a separate document group' });
  }
  if (d.recordId && d.type !== 'RECEIPT') {
    return res.status(400).json({ message: 'Only receipts can be linked to service records' });
  }

  const data = {
    type: d.type,
    recordId: d.recordId ?? null,
    attachmentGroupId: d.attachmentGroupId ?? null,
    fileData: d.fileData,
    mimeType: payload.mimeType,
    fileName: d.fileName?.split(/[\\/]/).pop()?.replace(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, '').trim().slice(0, 180) || null,
    extractedExpiry: toDate(finalExpiry),
    extractedIssuer: finalIssuer,
    referenceNumber: finalReference,
    notes: d.notes || null,
    vehicleId: vehicle.id,
    userId: req.userId!,
  };

  const recordId = d.recordId;
  const attachmentGroupId = d.attachmentGroupId;
  let document;
  if (recordId || attachmentGroupId) {
    const outcome = await prisma.$transaction(async (tx) => {
      if (recordId) {
        // Lock only the target record. A second upload must see the first commit.
        const records = await tx.$queryRaw<{ id: string }[]>`
          SELECT "id" FROM "MaintenanceRecord"
          WHERE "id" = ${recordId} AND "vehicleId" = ${vehicle.id}
          FOR UPDATE
        `;
        if (!records.length) return { kind: 'missing' } as const;
      } else {
        // Serializes a new document group across concurrent requests, including
        // its first upload, without requiring a separate group table.
        const vehicles = await tx.$queryRaw<{ id: string }[]>`
          SELECT "id" FROM "Vehicle" WHERE "id" = ${vehicle.id} AND "userId" = ${req.userId!}
          FOR UPDATE
        `;
        if (!vehicles.length) return { kind: 'missing' } as const;
      }
      const owner = await tx.user.findUniqueOrThrow({
        where: { id: req.userId! }, select: attachmentEntitlements,
      });
      const { tier, limit } = attachmentPolicy(owner);
      const count = await tx.document.count({
        where: { vehicleId: vehicle.id, ...(recordId ? { recordId } : { attachmentGroupId }) },
      });
      if (count >= limit) return { kind: 'limit', tier, limit } as const;
      return { kind: 'created', document: await tx.document.create({ data }) } as const;
    }, { isolationLevel: 'ReadCommitted' });
    if (outcome.kind === 'missing') {
      return res.status(404).json({ message: recordId ? 'Service record not found' : 'Vehicle not found' });
    }
    if (outcome.kind === 'limit') {
      return res.status(outcome.tier === 'homePlus' ? 409 : 403).json({
        code: 'ATTACHMENT_LIMIT',
        limit: outcome.limit,
        tier: outcome.tier,
        message: 'Current plan allows ' + outcome.limit + ' photo(s) per ' +
          (recordId ? 'service record.' : 'document group.'),
      });
    }
    document = outcome.document;
  } else {
    document = await prisma.document.create({ data });
  }

  const vehicleField = VEHICLE_EXPIRY_FIELD[d.type as keyof typeof VEHICLE_EXPIRY_FIELD];
  if (vehicleField && finalExpiry) {
    await prisma.vehicle.update({
      where: { id: vehicle.id, userId: req.userId },
      data: { [vehicleField]: toDate(finalExpiry) },
    });
  }

  res.status(201).json({ document: serialize(document) });
}

export async function updateDocument(req: Request, res: Response) {
  const vehicle = await assertOwnsVehicle(req.params.vehicleId, req.userId);
  if (!vehicle) return res.status(404).json({ message: 'Vehicle not found' });

  const existing = await prisma.document.findFirst({
    where: { id: req.params.documentId, vehicleId: vehicle.id },
  });
  if (!existing) return res.status(404).json({ message: 'Document not found' });

  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid input' });
  }
  const d = parsed.data;

  const document = await prisma.document.update({
    where: { id: existing.id },
    data: {
      ...(d.type !== undefined && { type: d.type }),
      ...(d.expiry !== undefined && { extractedExpiry: toDate(d.expiry) }),
      ...(d.issuer !== undefined && { extractedIssuer: d.issuer }),
      ...(d.referenceNumber !== undefined && { referenceNumber: d.referenceNumber }),
      ...(d.notes !== undefined && { notes: d.notes }),
    },
  });

  const type = (d.type ?? existing.type) as keyof typeof VEHICLE_EXPIRY_FIELD;
  const vehicleField = VEHICLE_EXPIRY_FIELD[type];
  if (vehicleField && d.expiry !== undefined) {
    await prisma.vehicle.update({
      where: { id: vehicle.id, userId: req.userId },
      data: { [vehicleField]: toDate(d.expiry) },
    });
  }

  res.json({ document: serialize(document) });
}

export async function deleteDocument(req: Request, res: Response) {
  const vehicle = await assertOwnsVehicle(req.params.vehicleId, req.userId);
  if (!vehicle) return res.status(404).json({ message: 'Vehicle not found' });

  const document = await prisma.document.findFirst({
    where: { id: req.params.documentId, vehicleId: vehicle.id },
  });
  if (!document) return res.status(404).json({ message: 'Document not found' });

  await prisma.document.delete({ where: { id: document.id } });
  res.status(204).send();
}
