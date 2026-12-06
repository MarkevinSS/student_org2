/**
 * DATABASE CONNECTION (Prisma → PostgreSQL)
 *  The connection link comes from DATABASE_URL:
 *    - locally:  in the .env file
 *    - Vercel:   Project → Settings → Environment Variables
 *  One shared client is reused so serverless functions don't open a new
 *  connection on every request.
 */
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis;

export const prisma = globalForPrisma.__studevalPrisma || new PrismaClient();

if (!globalForPrisma.__studevalPrisma) globalForPrisma.__studevalPrisma = prisma;
