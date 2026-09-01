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
      banner: 'https://loremflickr.com/800/450/webdevelopment,coding?lock=101',
      isFree: false,
      featuredOrder: 1,
      description:
        'Master HTML, CSS, JavaScript, React, Node.js and MongoDB. Build 10+ real-world projects and graduate with a full portfolio.',
      benefits: ['10+ real projects', 'Certificate included', 'Lifetime access', 'Placement assistance'],
      syllabus: {
        modules: [
          { level: 'Beginner', title: 'HTML & CSS Fundamentals', topics: ['Semantic HTML', 'Flexbox & Grid', 'Responsive design basics'] },
          { level: 'Beginner', title: 'JavaScript & ES6+', topics: ['Variables, functions & scope', 'Arrays, objects & destructuring', 'Async/await & promises'] },
          { level: 'Intermediate', title: 'React & Modern Frontend', topics: ['Components & props', 'Hooks & state management', 'Routing with React Router'] },
          { level: 'Intermediate', title: 'Node.js & Express', topics: ['REST API design', 'Middleware & authentication', 'Error handling'] },
          { level: 'Advanced', title: 'Databases with MongoDB', topics: ['Schema design', 'Aggregation pipelines', 'Indexing & performance'] },
          { level: 'Advanced', title: 'Capstone Project', topics: ['Full-stack architecture', 'Deployment to production', 'Code review & portfolio polish'] },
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
      banner: 'https://loremflickr.com/800/450/datascience,artificialintelligence?lock=102',
      isFree: false,
      featuredOrder: 2,
      description:
        'Learn Python, statistics, pandas, scikit-learn and deep learning. Build ML models end-to-end with real datasets.',
      benefits: ['Hands-on capstone', 'Python from zero', 'Career mentoring'],
      syllabus: {
        modules: [
          { level: 'Beginner', title: 'Python for Data Science', topics: ['NumPy & Pandas basics', 'Data cleaning', 'Exploratory data analysis'] },
          { level: 'Beginner', title: 'Statistics Essentials', topics: ['Descriptive statistics', 'Probability distributions', 'Hypothesis testing'] },
          { level: 'Intermediate', title: 'Machine Learning Algorithms', topics: ['Regression & classification', 'Decision trees & ensembles', 'Model evaluation'] },
          { level: 'Intermediate', title: 'Feature Engineering & Model Tuning', topics: ['Feature selection', 'Cross-validation', 'Hyperparameter tuning'] },
          { level: 'Advanced', title: 'Deep Learning Intro', topics: ['Neural network basics', 'CNNs & RNNs', 'Training with TensorFlow/PyTorch'] },
          { level: 'Advanced', title: 'Capstone Project', topics: ['End-to-end ML pipeline', 'Model deployment', 'Real dataset case study'] },
        ],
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
      banner: 'https://loremflickr.com/800/450/mobileapp,smartphone?lock=103',
      isFree: false,
      featuredOrder: 3,
      description:
        'Build beautiful cross-platform apps for iOS and Android with Flutter and Dart.',
      benefits: ['iOS + Android', 'Publish to stores', 'Portfolio apps'],
      syllabus: {
        modules: [
          { level: 'Beginner', title: 'Dart Fundamentals', topics: ['Syntax & types', 'Functions & classes', 'Async programming'] },
          { level: 'Beginner', title: 'Flutter Widgets', topics: ['Layout widgets', 'Navigation', 'Styling & theming'] },
          { level: 'Intermediate', title: 'State Management', topics: ['setState & Provider', 'Riverpod/Bloc basics', 'App architecture patterns'] },
          { level: 'Intermediate', title: 'Firebase Integration', topics: ['Authentication', 'Firestore database', 'Push notifications'] },
          { level: 'Advanced', title: 'Performance & Testing', topics: ['Widget & integration testing', 'Performance profiling', 'Platform channels'] },
          { level: 'Advanced', title: 'Publishing', topics: ['App store guidelines', 'Play Store & App Store release', 'Versioning & CI/CD'] },
        ],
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
      banner: 'https://loremflickr.com/800/450/cloudcomputing,server?lock=104',
      isFree: false,
      featuredOrder: null,
      description:
        'From EC2 to Kubernetes: master AWS, Docker, CI/CD pipelines and Infrastructure as Code.',
      benefits: ['AWS exam ready', 'Live labs', 'Resume review'],
      syllabus: {
        modules: [
          { level: 'Beginner', title: 'Linux Essentials', topics: ['Shell basics', 'File permissions & processes', 'Networking fundamentals'] },
          { level: 'Beginner', title: 'AWS Core Services', topics: ['EC2 & S3', 'IAM & security groups', 'VPC basics'] },
          { level: 'Intermediate', title: 'Docker & Containers', topics: ['Images & Dockerfiles', 'Docker Compose', 'Container registries'] },
          { level: 'Intermediate', title: 'Kubernetes', topics: ['Pods & deployments', 'Services & ingress', 'ConfigMaps & secrets'] },
          { level: 'Advanced', title: 'CI/CD Pipelines', topics: ['GitHub Actions/Jenkins', 'Infrastructure as Code (Terraform)', 'Blue-green & canary deploys'] },
          { level: 'Advanced', title: 'Monitoring & Scaling', topics: ['CloudWatch & logging', 'Auto-scaling', 'Cost optimization'] },
        ],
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
      banner: 'https://loremflickr.com/800/450/uxdesign,wireframe?lock=105',
      isFree: false,
      featuredOrder: null,
      description:
        'Design thinking, wireframing, prototyping and Figma mastery for aspiring designers.',
      benefits: ['Figma projects', 'Portfolio review', 'Design critiques'],
      syllabus: {
        modules: [
          { level: 'Beginner', title: 'Design Principles', topics: ['Color & typography', 'Visual hierarchy', 'Design systems basics'] },
          { level: 'Beginner', title: 'Wireframing', topics: ['Low-fidelity sketches', 'Information architecture', 'User flows'] },
          { level: 'Intermediate', title: 'Prototyping in Figma', topics: ['Components & auto layout', 'Interactive prototypes', 'Design handoff'] },
          { level: 'Intermediate', title: 'Interaction Design', topics: ['Micro-interactions', 'Accessibility (a11y)', 'Responsive design patterns'] },
          { level: 'Advanced', title: 'Usability Testing', topics: ['Test planning & scripts', 'Moderated vs unmoderated testing', 'Synthesizing findings'] },
          { level: 'Advanced', title: 'Portfolio & Case Studies', topics: ['Building a case study', 'Presenting design decisions', 'Freelance/job readiness'] },
        ],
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
      banner: 'https://loremflickr.com/800/450/cybersecurity,hacking?lock=106',
      isFree: false,
      featuredOrder: null,
      description:
        'Hands-on network security, penetration testing and defensive strategies.',
      benefits: ['Capture-the-flag labs', 'CEH aligned', 'Mock interviews'],
      syllabus: {
        modules: [
          { level: 'Beginner', title: 'Networking & Security', topics: ['TCP/IP fundamentals', 'Firewalls & VPNs', 'Common attack vectors'] },
          { level: 'Beginner', title: 'Security Fundamentals', topics: ['Cryptography basics', 'Authentication & access control', 'Security policies'] },
          { level: 'Intermediate', title: 'Reconnaissance', topics: ['OSINT techniques', 'Network scanning (Nmap)', 'Vulnerability assessment'] },
          { level: 'Intermediate', title: 'Web App Pentesting', topics: ['OWASP Top 10', 'SQL injection & XSS', 'Burp Suite hands-on labs'] },
          { level: 'Advanced', title: 'Exploitation & Post-Exploitation', topics: ['Metasploit framework', 'Privilege escalation', 'Lateral movement'] },
          { level: 'Advanced', title: 'Incident Response', topics: ['Threat detection', 'Forensics basics', 'Reporting & remediation'] },
        ],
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
      banner: 'https://loremflickr.com/800/450/javascript,programming?lock=107',
      isFree: false,
      featuredOrder: null,
      description:
        'Modern React, Server Components, TypeScript and full-stack APIs with Next.js 14.',
      benefits: ['TypeScript mastery', 'SSR & ISR', 'Deploy to Vercel'],
      syllabus: {
        modules: [
          { level: 'Beginner', title: 'TypeScript Deep Dive', topics: ['Types & interfaces', 'Generics', 'Type-safe React patterns'] },
          { level: 'Beginner', title: 'Next.js App Router', topics: ['File-based routing', 'Layouts & pages', 'Client vs server components'] },
          { level: 'Intermediate', title: 'Server Actions & APIs', topics: ['Data fetching patterns', 'Server actions', 'Route handlers'] },
          { level: 'Intermediate', title: 'Styling & State', topics: ['Tailwind in Next.js', 'Global state patterns', 'Form handling'] },
          { level: 'Advanced', title: 'Performance & SEO', topics: ['Caching & revalidation', 'Image/font optimization', 'Metadata & SEO'] },
          { level: 'Advanced', title: 'Deployment', topics: ['Vercel deployment', 'Environment configs', 'CI checks & previews'] },
        ],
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
      banner: 'https://loremflickr.com/800/450/python,coding?lock=108',
      isFree: true,
      featuredOrder: null,
      description:
        'Start your programming journey — learn Python syntax, control flow and functions with fun exercises.',
      benefits: ['100% free', 'No prerequisites', 'Fast-track to data science'],
      syllabus: {
        modules: [
          { level: 'Beginner', title: 'Getting Started', topics: ['Installing Python', 'Using the REPL & scripts', 'Your first program'] },
          { level: 'Beginner', title: 'Variables & Types', topics: ['Numbers, strings & booleans', 'Lists, tuples & dictionaries', 'Type conversion'] },
          { level: 'Beginner', title: 'Control Flow', topics: ['If/else statements', 'For & while loops', 'Practice exercises'] },
          { level: 'Intermediate', title: 'Functions & Modules', topics: ['Defining functions', 'Arguments & return values', 'Importing modules'] },
        ],
      },
      plans: [],
      videos: [
        { moduleName: 'Module 1', title: 'Installing Python', duration: '0:25:00', order: 1, isFree: true },
        { moduleName: 'Module 2', title: 'Variables & Data Types', duration: '0:55:20', order: 2, isFree: true },
      ],
    },
    {
      title: '3D website',
      slug: '3d-model-web',
      category: 'web-development',
      trainer: 'Mobile Development',
      duration: '6 weeks',
      banner: 'https://loremflickr.com/800/450/3drendering,cgi?lock=109',
      isFree: false,
      featuredOrder: null,
      description:
        'Build interactive 3D experiences for the web with Three.js, WebGL and react-three-fiber.',
      benefits: ['Real 3D projects', 'Shader basics', 'Certificate included'],
      syllabus: {
        modules: [
          { level: 'Beginner', title: '3D on the Web Basics', topics: ['What is WebGL & Three.js', 'Setting up a 3D scene', 'Cameras & lighting'] },
          { level: 'Beginner', title: 'Geometry & Materials', topics: ['Meshes & geometries', 'Materials & textures', 'Basic animation loop'] },
          { level: 'Intermediate', title: 'Interactivity', topics: ['Mouse & scroll-driven animation', 'Loading 3D models (GLTF)', 'Orbit controls'] },
          { level: 'Intermediate', title: 'Performance', topics: ['Optimizing draw calls', 'LOD & asset compression', 'Responsive 3D layouts'] },
          { level: 'Advanced', title: 'Advanced Effects', topics: ['Shaders & post-processing', 'Physics integration', 'Custom GLSL basics'] },
          { level: 'Advanced', title: 'Production 3D Website', topics: ['Integrating with React (react-three-fiber)', 'Deployment & asset pipelines', 'Portfolio project'] },
        ],
      },
      plans: [
        { planName: '3D', price: 400, duration: '6 months access', validity: 180, certAvailable: true },
      ],
      videos: [
        { moduleName: 'Module 1', title: 'Setting Up a Three.js Scene', duration: '1:10:00', order: 1, isFree: true },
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
        isFree: cd.isFree,
        featuredOrder: cd.featuredOrder,
        benefits: cd.benefits,
        syllabus: cd.syllabus,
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
