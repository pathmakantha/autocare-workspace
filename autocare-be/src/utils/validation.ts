import { z } from 'zod';

/**
 * Every free-text field gets an explicit ceiling. Postgres `text` columns are
 * unbounded, so without one a single request can store an arbitrary number of
 * megabytes — a cheap way to run up storage cost and slow every later read.
 */
export function boundedString(max: number, min = 1) {
  return z.string().trim().min(min).max(max);
}

export const optionalText = (max: number) =>
  z.string().trim().max(max).optional().nullable();

/** Emails are normalised to lowercase so `A@b.com` and `a@b.com` can't become two accounts. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Enter a valid email address')
  .max(254); // RFC 5321 maximum

/**
 * `new Date('nonsense')` yields an Invalid Date, which Prisma then rejects deep in
 * the driver with an opaque 500. Validating the shape up front keeps that a clean
 * 400 and stops absurd years (0001, 999999) from reaching the database.
 */
export const isoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/, 'Expected a YYYY-MM-DD date')
  .refine((v) => {
    const t = Date.parse(v);
    if (Number.isNaN(t)) return false;
    const year = new Date(t).getUTCFullYear();
    return year >= 1900 && year <= 2200;
  }, 'Date is out of range');

export const optionalIsoDate = isoDateSchema.optional().nullable();

/** Safe counterpart to a bare `new Date(value)` on an already-validated string. */
export function toDate(value?: string | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Only formats that can be rendered as an inert image or a PDF. An unrestricted
 * mime type stored alongside the bytes and echoed back on read is how a stored
 * XSS gets into the web build: `image/svg+xml` and `text/html` both execute
 * script when handed to a browser.
 */
export const ALLOWED_DOCUMENT_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'application/pdf',
] as const;

export const documentMimeSchema = z.enum(ALLOWED_DOCUMENT_MIME_TYPES);

/** 8 MB of raw bytes; base64 inflates by ~4/3, hence the larger string budget. */
export const MAX_DOCUMENT_BYTES = 8 * 1024 * 1024;
const MAX_DATA_URI_LENGTH = Math.ceil((MAX_DOCUMENT_BYTES * 4) / 3) + 128;

const DATA_URI_RE = /^data:([a-z]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/]+={0,2})$/;

export interface ParsedDataUri {
  mimeType: string;
  byteLength: number;
}

/**
 * Parses a `data:` URI strictly: the declared mime type must be on the allowlist,
 * the payload must be well-formed base64, and the decoded size must be within
 * budget. Anything else is rejected rather than stored and served back later.
 */
export function parseDataUri(value: string): ParsedDataUri | null {
  if (value.length > MAX_DATA_URI_LENGTH) return null;
  const match = DATA_URI_RE.exec(value);
  if (!match) return null;

  const [, mimeType, base64] = match;
  if (!(ALLOWED_DOCUMENT_MIME_TYPES as readonly string[]).includes(mimeType)) return null;

  // Base64 encodes in 4-character groups, so a length that isn't a multiple of four is
  // truncated or corrupt. Node's decoder silently drops the ragged tail rather than
  // failing, which would store a subtly broken file; rejecting it here is explicit.
  if (base64.length % 4 !== 0) return null;

  const byteLength = Buffer.byteLength(base64, 'base64');
  if (byteLength === 0 || byteLength > MAX_DOCUMENT_BYTES) return null;

  return { mimeType, byteLength };
}
