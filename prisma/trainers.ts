import { copyFileSync, existsSync, mkdirSync } from 'fs';
import { join, extname } from 'path';
import type { PrismaClient } from '@prisma/client';

/**
 * The trainers shown in the homepage "Meet our trainers" section.
 *
 * `photo` is a file in prisma/seed-assets/trainers/. It is copied into the API's
 * uploads/images folder and served at /uploads/images/<file>, the same place a
 * photo uploaded from the admin panel lives. A trainer without a photo shows
 * the first letter of their name.
 *
 * `courseTag` links the demo courses in seed.ts to a trainer.
 * `legacyNames` are the demo trainers an older seed created: an existing row
 * with one of those names is renamed in place, so its courses and batches stay linked.
 */
interface TrainerSeed {
  name: string;
  specialization: string;
  experience: string;
  qualification?: string;
  bio?: string;
  photo?: string;
  courseTag?: string;
  legacyNames?: string[];
}

export const trainersData: TrainerSeed[] = [
  {
    name: 'Antony Praveen',
    specialization: 'AI SPECIALIST ENGINEER',
    experience: '5 + years of Experience in AI Training',
    photo: 'antony-praveen.jpg',
    courseTag: 'Full Stack Development',
    legacyNames: ['Rajesh Kumar'],
  },
  {
    name: 'Jayanthi',
    specialization: 'AI-Enhanced Counselling Psychologist',
    experience: 'Corporate Trainer and Psychologist',
    photo: 'jayanthi.jpg',
  },
  {
    name: 'Rivin',
    specialization: 'AI Cyber Defense Expert',
    experience: '8+ Years of Experience of Cloud, Networking, Cybersecurity',
    photo: 'rivin.jpg',
    courseTag: 'Cybersecurity',
    legacyNames: ['Sneha Reddy'],
  },
  {
    name: 'Sai Babu',
    specialization: 'AI Powered Financial Growth',
    experience: '20 + years of Experience in Banking and Finance',
    photo: 'sai-babu.jpg',
  },
  {
    name: 'Selvanayagam',
    specialization: 'AI SPECIALIST ENGINEER, Digital Marketing',
    experience: '5+ years of experience in Digital Marketing',
    photo: 'selvanayagam.jpg',
    courseTag: 'Mobile Development',
    legacyNames: ['Arun Nair'],
  },
  {
    name: 'Vivek',
    specialization: 'AI Trading & Market Analysis Specialist',
    experience: 'AI-Powered Trading Mentor | 10+ Years of Experience',
    photo: 'vivek.jpg',
    courseTag: 'Data Science & Machine Learning',
    legacyNames: ['Priya Sharma'],
  },
];

const ASSETS_DIR = join(__dirname, 'seed-assets', 'trainers');

function uploadsImagesDir(): string {
  if (process.env.UPLOADS_DIR) {
    return join(process.env.UPLOADS_DIR, 'images');
  }
  // Same root the API uses: the workspace root's uploads/ folder.
  return join(__dirname, '..', 'uploads', 'images');
}

/** Copies the trainer's photo into uploads and returns its served path, or undefined. */
function publishPhoto(photo: string | undefined): string | undefined {
  if (!photo) return undefined;
  const source = join(ASSETS_DIR, photo);
  if (!existsSync(source)) {
    console.warn(`  ! trainer photo not found: ${source}`);
    return undefined;
  }
  const dir = uploadsImagesDir();
  mkdirSync(dir, { recursive: true });
  const target = `trainer-${photo.replace(extname(photo), '')}${extname(photo).toLowerCase()}`;
  copyFileSync(source, join(dir, target));
  return `/uploads/images/${target}`;
}

/** Creates or updates the trainers and returns courseTag → trainer id. */
export async function syncTrainers(prisma: PrismaClient): Promise<Map<string, string>> {
  const byTag = new Map<string, string>();

  for (const t of trainersData) {
    const image = publishPhoto(t.photo);
    const data = {
      name: t.name,
      specialization: t.specialization,
      experience: t.experience,
      qualification: t.qualification ?? null,
      bio: t.bio ?? null,
      ...(image ? { image } : {}),
    };

    const existing =
      (await prisma.trainer.findFirst({ where: { name: t.name } })) ??
      (t.legacyNames?.length
        ? await prisma.trainer.findFirst({ where: { name: { in: t.legacyNames } } })
        : null);
    const trainer = existing
      ? await prisma.trainer.update({ where: { id: existing.id }, data })
      : await prisma.trainer.create({ data });

    if (t.courseTag) byTag.set(t.courseTag, trainer.id);
  }

  return byTag;
}
