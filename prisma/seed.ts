import { PrismaClient, Role, CourseLevel } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const hashedPassword = await bcrypt.hash('admin123', 12);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@antonycourses.com' },
    update: {},
    create: {
      email: 'admin@antonycourses.com',
      password: hashedPassword,
      firstName: 'Admin',
      lastName: 'User',
      role: Role.ADMIN,
      isEmailVerified: true,
    },
  });

  const instructor = await prisma.user.upsert({
    where: { email: 'instructor@antonycourses.com' },
    update: {},
    create: {
      email: 'instructor@antonycourses.com',
      password: hashedPassword,
      firstName: 'John',
      lastName: 'Doe',
      role: Role.INSTRUCTOR,
      isEmailVerified: true,
    },
  });

  const student = await prisma.user.upsert({
    where: { email: 'student@antonycourses.com' },
    update: {},
    create: {
      email: 'student@antonycourses.com',
      password: hashedPassword,
      firstName: 'Jane',
      lastName: 'Smith',
      role: Role.STUDENT,
      isEmailVerified: true,
    },
  });

  const category = await prisma.category.upsert({
    where: { slug: 'web-development' },
    update: {},
    create: {
      name: 'Web Development',
      slug: 'web-development',
      description: 'Learn web development from scratch',
      isActive: true,
    },
  });

  console.log('Seed completed:', {
    admin: admin.email,
    instructor: instructor.email,
    student: student.email,
    category: category.name,
  });
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
