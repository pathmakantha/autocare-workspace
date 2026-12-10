import { PrismaClient } from '@prisma/client';
import env from './config/env';

/**
 * A single client, reused across hot reloads and across warm serverless invocations.
 * A fresh PrismaClient per module load leaks connections until the database refuses
 * new ones — an availability problem that looks like an outage.
 *
 * Logging is limited to warnings and errors: Prisma's `query` log writes every
 * statement, including the parameter values, which would put password hashes, reset
 * code hashes, and stored document bytes into the server log.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: env.isProduction ? ['error'] : ['warn', 'error'],
    errorFormat: 'minimal',
  });

if (!env.isProduction) globalForPrisma.prisma = prisma;

export default prisma;
