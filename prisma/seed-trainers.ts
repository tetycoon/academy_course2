/**
 * Updates only the trainers (names, titles, photos) without re-running the full
 * seed, which would add duplicate demo videos, batches and sessions.
 * Run from apps/api with the root .env loaded (it holds DATABASE_URL):
 *   set -a && . ../../.env && set +a && npx tsx ../../prisma/seed-trainers.ts
 */
import { PrismaClient } from '@prisma/client';
import { syncTrainers, trainersData } from './trainers';

const prisma = new PrismaClient();

syncTrainers(prisma)
  .then(() => console.log(`Synced ${trainersData.length} trainers.`))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
