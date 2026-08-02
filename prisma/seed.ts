import {
  PrismaClient,
  Role,
  CourseStatus,
  SessionStatus,
  MaterialType,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const hashedPassword = await bcrypt.hash('admin123', 12);

  const admin = await prisma.admin.upsert({
    where: { email: 'admin@antonycourses.com' },
    update: {},
    create: {
      email: 'admin@antonycourses.com',
      passwordHash: hashedPassword,
      name: 'Admin User',
      role: Role.ADMIN,
    },
  });

  // ─────────────────────────────────────────────
  // Categories
  // ─────────────────────────────────────────────
  const categoriesData = [
    { name: 'Web Development', slug: 'web-development', icon: '🌐' },
    { name: 'Data Science & AI', slug: 'data-science-ai', icon: '🤖' },
    { name: 'Mobile Development', slug: 'mobile-development', icon: '📱' },
    { name: 'Cloud & DevOps', slug: 'cloud-devops', icon: '☁️' },
    { name: 'UI/UX Design', slug: 'ui-ux-design', icon: '🎨' },
    { name: 'Cybersecurity', slug: 'cybersecurity', icon: '🛡️' },
  ];

  const categories = new Map<string, string>();
  for (const c of categoriesData) {
    const cat = await prisma.category.upsert({
      where: { slug: c.slug },
      update: { name: c.name, icon: c.icon },
      create: {
        name: c.name,
        slug: c.slug,
        icon: c.icon,
        description: `${c.name} courses at Antony Online Courses`,
      },
    });
    categories.set(c.slug, cat.id);
  }

  // ─────────────────────────────────────────────
  // Trainers
  // ─────────────────────────────────────────────
  const trainersData = [
    {
      name: 'Rajesh Kumar',
      qualification: 'M.Tech, IIT Madras',
      experience: '12+ years',
      specialization: 'Full Stack Development',
      bio: 'Ex-Senior Engineer at a leading product company with a passion for teaching web fundamentals.',
    },
    {
      name: 'Priya Sharma',
      qualification: 'PhD in Computer Science',
      experience: '10+ years',
      specialization: 'Data Science & Machine Learning',
      bio: 'Data scientist who loves turning complex concepts into simple, hands-on lessons.',
    },
    {
      name: 'Arun Nair',
      qualification: 'B.Tech, NIT Calicut',
      experience: '9+ years',
      specialization: 'Mobile Development',
      bio: 'Flutter & React Native specialist building production apps for startups.',
    },
    {
      name: 'Sneha Reddy',
      qualification: 'MS in Information Security',
      experience: '8+ years',
      specialization: 'Cybersecurity',
      bio: 'Security researcher and ethical hacking trainer.',
    },
  ];

  const trainers = new Map<string, string>();
  for (const t of trainersData) {
    let trainer = await prisma.trainer.findFirst({ where: { name: t.name } });
    if (!trainer) {
      trainer = await prisma.trainer.create({ data: t });
    } else {
      trainer = await prisma.trainer.update({
        where: { id: trainer.id },
        data: { qualification: t.qualification, experience: t.experience },
      });
    }
    trainers.set(t.specialization, trainer.id);
  }

  // ─────────────────────────────────────────────
  // Courses (published, for landing page demo)
  // ─────────────────────────────────────────────
  const coursesData = [
    {
      title: 'Complete Web Development Bootcamp',
      slug: 'complete-web-development-bootcamp',
      category: 'web-development',
      trainer: 'Full Stack Development',
      duration: '12 weeks',
      banner: 'https://picsum.photos/seed/webdev/800/450',
      isFree: false,
      featuredOrder: 1,
      description:
        'Master HTML, CSS, JavaScript, React, Node.js and MongoDB. Build 10+ real-world projects and graduate with a full portfolio.',
      benefits: ['10+ real projects', 'Certificate included', 'Lifetime access', 'Placement assistance'],
      syllabus: {
        modules: [
          'HTML & CSS Fundamentals',
          'JavaScript & ES6+',
          'React & Modern Frontend',
          'Node.js & Express',
          'Databases with MongoDB',
          'Capstone Project',
        ],
      },
      plans: [
        { planName: 'Self-Paced', price: 5999, duration: '6 months access', validity: 180, certAvailable: true },
        { planName: 'Batch (Live)', price: 12999, duration: '12 weeks live + 1yr access', validity: 365, certAvailable: true },
      ],
      videos: [
        { moduleName: 'Module 1', title: 'HTML & CSS Crash Course', duration: '2:15:30', order: 1, isFree: true },
        { moduleName: 'Module 1', title: 'Responsive Design Basics', duration: '1:40:12', order: 2, isFree: true },
        { moduleName: 'Module 2', title: 'JavaScript Fundamentals', duration: '3:05:44', order: 3 },
        { moduleName: 'Module 3', title: 'React Components & State', duration: '2:50:20', order: 4 },
      ],
    },
    {
      title: 'Data Science & Machine Learning Masterclass',
      slug: 'data-science-ml-masterclass',
      category: 'data-science-ai',
      trainer: 'Data Science & Machine Learning',
      duration: '16 weeks',
      banner: 'https://picsum.photos/seed/dsml/800/450',
      isFree: false,
      featuredOrder: 2,
      description:
        'Learn Python, statistics, pandas, scikit-learn and deep learning. Build ML models end-to-end with real datasets.',
      benefits: ['Hands-on capstone', 'Python from zero', 'Career mentoring'],
      syllabus: {
        modules: ['Python for Data Science', 'Statistics Essentials', 'Machine Learning Algorithms', 'Deep Learning Intro', 'Capstone Project'],
      },
      plans: [
        { planName: 'Self-Paced', price: 7999, duration: '8 months access', validity: 240, certAvailable: true },
        { planName: 'Batch (Live)', price: 15999, duration: '16 weeks live', validity: 365, certAvailable: true },
      ],
      videos: [
        { moduleName: 'Module 1', title: 'Python Basics for Data Science', duration: '2:10:00', order: 1, isFree: true },
        { moduleName: 'Module 1', title: 'Pandas & Data Cleaning', duration: '1:55:32', order: 2 },
        { moduleName: 'Module 2', title: 'Regression & Classification', duration: '3:20:18', order: 3 },
      ],
    },
    {
      title: 'Flutter Mobile App Development',
      slug: 'flutter-mobile-app-development',
      category: 'mobile-development',
      trainer: 'Mobile Development',
      duration: '8 weeks',
      banner: 'https://picsum.photos/seed/flutter/800/450',
      isFree: false,
      featuredOrder: 3,
      description:
        'Build beautiful cross-platform apps for iOS and Android with Flutter and Dart.',
      benefits: ['iOS + Android', 'Publish to stores', 'Portfolio apps'],
      syllabus: {
        modules: ['Dart Fundamentals', 'Flutter Widgets', 'State Management', 'Firebase Integration', 'Publishing'],
      },
      plans: [
        { planName: 'Self-Paced', price: 4999, duration: '6 months access', validity: 180, certAvailable: true },
      ],
      videos: [
        { moduleName: 'Module 1', title: 'Dart Language Basics', duration: '1:45:12', order: 1, isFree: true },
        { moduleName: 'Module 1', title: 'First Flutter App', duration: '1:20:45', order: 2 },
      ],
    },
    {
      title: 'AWS Cloud & DevOps Engineer',
      slug: 'aws-cloud-devops-engineer',
      category: 'cloud-devops',
      trainer: 'Full Stack Development',
      duration: '10 weeks',
      banner: 'https://picsum.photos/seed/aws/800/450',
      isFree: false,
      featuredOrder: null,
      description:
        'From EC2 to Kubernetes: master AWS, Docker, CI/CD pipelines and Infrastructure as Code.',
      benefits: ['AWS exam ready', 'Live labs', 'Resume review'],
      syllabus: {
        modules: ['AWS Core Services', 'Linux Essentials', 'Docker & Containers', 'Kubernetes', 'CI/CD Pipelines'],
      },
      plans: [
        { planName: 'Self-Paced', price: 6999, duration: '8 months access', validity: 240, certAvailable: true },
      ],
      videos: [
        { moduleName: 'Module 1', title: 'AWS Foundations', duration: '2:05:10', order: 1, isFree: true },
        { moduleName: 'Module 2', title: 'Docker in Depth', duration: '2:35:00', order: 2 },
      ],
    },
    {
      title: 'UI/UX Design Fundamentals',
      slug: 'ui-ux-design-fundamentals',
      category: 'ui-ux-design',
      trainer: 'Full Stack Development',
      duration: '6 weeks',
      banner: 'https://picsum.photos/seed/uiux/800/450',
      isFree: false,
      featuredOrder: null,
      description:
        'Design thinking, wireframing, prototyping and Figma mastery for aspiring designers.',
      benefits: ['Figma projects', 'Portfolio review', 'Design critiques'],
      syllabus: {
        modules: ['Design Principles', 'Wireframing', 'Prototyping in Figma', 'Usability Testing'],
      },
      plans: [
        { planName: 'Self-Paced', price: 3999, duration: '6 months access', validity: 180, certAvailable: true },
      ],
      videos: [
        { moduleName: 'Module 1', title: 'Intro to Design Thinking', duration: '1:30:00', order: 1, isFree: true },
        { moduleName: 'Module 2', title: 'Figma Basics', duration: '1:50:22', order: 2 },
      ],
    },
    {
      title: 'Cybersecurity & Ethical Hacking',
      slug: 'cybersecurity-ethical-hacking',
      category: 'cybersecurity',
      trainer: 'Cybersecurity',
      duration: '12 weeks',
      banner: 'https://picsum.photos/seed/security/800/450',
      isFree: false,
      featuredOrder: null,
      description:
        'Hands-on network security, penetration testing and defensive strategies.',
      benefits: ['Capture-the-flag labs', 'CEH aligned', 'Mock interviews'],
      syllabus: {
        modules: ['Networking & Security', 'Reconnaissance', 'Web App Pentesting', 'Incident Response'],
      },
      plans: [
        { planName: 'Self-Paced', price: 8999, duration: '8 months access', validity: 240, certAvailable: true },
      ],
      videos: [
        { moduleName: 'Module 1', title: 'Networking Fundamentals', duration: '2:00:15', order: 1, isFree: true },
        { moduleName: 'Module 2', title: 'Recon Techniques', duration: '1:40:33', order: 2 },
      ],
    },
    {
      title: 'Full Stack with Next.js & TypeScript',
      slug: 'full-stack-nextjs-typescript',
      category: 'web-development',
      trainer: 'Full Stack Development',
      duration: '8 weeks',
      banner: 'https://picsum.photos/seed/nextjs/800/450',
      isFree: false,
      featuredOrder: null,
      description:
        'Modern React, Server Components, TypeScript and full-stack APIs with Next.js 14.',
      benefits: ['TypeScript mastery', 'SSR & ISR', 'Deploy to Vercel'],
      syllabus: {
        modules: ['Next.js App Router', 'TypeScript Deep Dive', 'Server Actions & APIs', 'Deployment'],
      },
      plans: [
        { planName: 'Self-Paced', price: 5499, duration: '6 months access', validity: 180, certAvailable: true },
      ],
      videos: [
        { moduleName: 'Module 1', title: 'Next.js App Router Crash Course', duration: '1:35:40', order: 1, isFree: true },
      ],
    },
    {
      title: 'Python for Beginners (Free)',
      slug: 'python-for-beginners',
      category: 'data-science-ai',
      trainer: 'Data Science & Machine Learning',
      duration: '4 weeks',
      banner: 'https://picsum.photos/seed/python/800/450',
      isFree: true,
      featuredOrder: null,
      description:
        'Start your programming journey — learn Python syntax, control flow and functions with fun exercises.',
      benefits: ['100% free', 'No prerequisites', 'Fast-track to data science'],
      syllabus: {
        modules: ['Getting Started', 'Variables & Types', 'Control Flow', 'Functions & Modules'],
      },
      plans: [],
      videos: [
        { moduleName: 'Module 1', title: 'Installing Python', duration: '0:25:00', order: 1, isFree: true },
        { moduleName: 'Module 2', title: 'Variables & Data Types', duration: '0:55:20', order: 2, isFree: true },
      ],
    },
  ];

  const courseIds: string[] = [];
  for (const cd of coursesData) {
    const course = await prisma.course.upsert({
      where: { slug: cd.slug },
      update: {
        title: cd.title,
        categoryId: categories.get(cd.category),
        trainerId: trainers.get(cd.trainer),
        duration: cd.duration,
        banner: cd.banner,
        description: cd.description,
        status: CourseStatus.PUBLISHED,
        featuredOrder: cd.featuredOrder,
        benefits: cd.benefits,
      },
      create: {
        title: cd.title,
        slug: cd.slug,
        categoryId: categories.get(cd.category),
        trainerId: trainers.get(cd.trainer),
        duration: cd.duration,
        banner: cd.banner,
        description: cd.description,
        status: CourseStatus.PUBLISHED,
        isFree: cd.isFree,
        featuredOrder: cd.featuredOrder,
        benefits: cd.benefits,
        syllabus: cd.syllabus,
      },
    });
    courseIds.push(course.id);

    for (const plan of cd.plans) {
      await prisma.coursePlan.upsert({
        where: { courseId_planName: { courseId: course.id, planName: plan.planName } },
        update: { price: plan.price, duration: plan.duration, certAvailable: plan.certAvailable },
        create: {
          courseId: course.id,
          planName: plan.planName,
          price: plan.price,
          duration: plan.duration,
          validity: plan.validity,
          certAvailable: plan.certAvailable,
          features: plan.planName === 'Batch (Live)' ? ['Live classes', 'Doubt clearing', 'Certificate'] : ['Recorded videos', 'Certificate'],
        },
      });
    }

    for (const video of cd.videos) {
      await prisma.recordedVideo.create({
        data: {
          courseId: course.id,
          moduleName: video.moduleName,
          title: video.title,
          videoUrl: `https://videos.antonycourses.com/${course.slug}/${video.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.mp4`,
          duration: video.duration,
          order: video.order,
          isFree: video.isFree,
        },
      });
    }

    await prisma.material.create({
      data: {
        courseId: course.id,
        title: `${cd.title} - Notes & Resources`,
        fileUrl: `https://files.antonycourses.com/${course.slug}/resources.zip`,
        type: MaterialType.ZIP,
        order: 1,
      },
    });

    await prisma.batch.create({
      data: {
        name: `${cd.title} - Batch 1`,
        courseId: course.id,
        trainerId: trainers.get(cd.trainer),
        slotTime: '7:00 PM IST (Mon/Wed/Fri)',
        meetingLink: 'https://meet.antonycourses.com/live',
        startDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    await prisma.session.create({
      data: {
        courseId: course.id,
        trainerId: trainers.get(cd.trainer),
        title: `${cd.title} - Orientation`,
        meetingLink: 'https://meet.antonycourses.com/live',
        scheduledAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        status: SessionStatus.SCHEDULED,
      },
    });
  }

  // ─────────────────────────────────────────────
  // Demo customers (paid — used for testing)
  // ─────────────────────────────────────────────
  await prisma.customer.upsert({
    where: { email: 'student@antonycourses.com' },
    update: {},
    create: {
      name: 'Jane Smith',
      email: 'student@antonycourses.com',
      mobile: '9876543210',
      city: 'Chennai',
      state: 'Tamil Nadu',
    },
  });

  await prisma.customer.upsert({
    where: { email: 'rohit@example.com' },
    update: {},
    create: {
      name: 'Rohit Verma',
      email: 'rohit@example.com',
      mobile: '9123456780',
      city: 'Bengaluru',
      state: 'Karnataka',
    },
  });

  console.log('Seed completed:', {
    admin: admin.email,
    categories: categoriesData.length,
    trainers: trainersData.length,
    courses: courseIds.length,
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
