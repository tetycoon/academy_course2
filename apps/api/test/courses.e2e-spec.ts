import { INestApplication } from '@nestjs/common';
import { createE2eApp, loginAdmin, authHeader } from './e2e-utils';

describe('Courses (e2e) — functional checklist 7.2.2', () => {
  let app: INestApplication;
  let http: ReturnType<typeof createE2eApp> extends Promise<infer T> ? T['http'] : never;
  let prisma: ReturnType<typeof createE2eApp> extends Promise<infer T> ? T['prisma'] : never;
  let adminToken: string;

  const uniqueSlug = () => `e2e-course-${Date.now()}`;

  beforeAll(async () => {
    ({ app, http, prisma } = await createE2eApp());
    adminToken = await loginAdmin(http, prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  async function createCourse(published = false) {
    const slug = uniqueSlug();
    const res = await http
      .post('/api/courses')
      .set(authHeader(adminToken))
      .send({
        title: `E2E Course ${Date.now()}`,
        slug,
        categoryId: (
          await prisma.category.findFirstOrThrow({ select: { id: true } })
        ).id,
        trainerId: (
          await prisma.trainer.findFirstOrThrow({ select: { id: true } })
        ).id,
        duration: '8 weeks',
        description: 'E2E test course description',
        syllabus: { modules: ['Module 1'] },
      })
      .expect(201);

    if (published) {
      await http
        .patch(`/api/courses/${res.body.data.id}/publish`)
        .set(authHeader(adminToken))
        .expect(200);
    }

    return { id: res.body.data.id, slug };
  }

  describe('Admin CRUD', () => {
    it('creates a course with all fields → 201', async () => {
      const res = await http
        .post('/api/courses')
        .set(authHeader(adminToken))
        .send({
          title: 'Brand New Course',
          slug: uniqueSlug(),
          categoryId: (
            await prisma.category.findFirstOrThrow({ select: { id: true } })
          ).id,
          trainerId: (
            await prisma.trainer.findFirstOrThrow({ select: { id: true } })
          ).id,
          duration: '6 weeks',
          description: 'Description',
          syllabus: { modules: ['A', 'B'] },
        })
        .expect(201);

      expect(res.body.data.title).toBe('Brand New Course');
      expect(res.body.data.status).toBe('DRAFT');
    });

    it('rejects a course without title → 400', async () => {
      await http
        .post('/api/courses')
        .set(authHeader(adminToken))
        .send({ description: 'No title here' })
        .expect(400);
    });

    it('updates a course → 200', async () => {
      const { id } = await createCourse();
      const res = await http
        .patch(`/api/courses/${id}`)
        .set(authHeader(adminToken))
        .send({ duration: '10 weeks' })
        .expect(200);

      expect(res.body.data.duration).toBe('10 weeks');
    });

    it('soft-deletes a course → deletedAt set', async () => {
      const { id } = await createCourse();
      await http
        .delete(`/api/courses/${id}`)
        .set(authHeader(adminToken))
        .expect(200);

      const course = await prisma.course.findUnique({ where: { id } });
      expect(course?.deletedAt).not.toBeNull();
    });

    it('archives (unpublishes) a course → hidden from public API', async () => {
      const { id } = await createCourse(true);

      await http
        .patch(`/api/courses/${id}/archive`)
        .set(authHeader(adminToken))
        .expect(200);

      const list = await http.get('/api/courses').expect(200);
      const ids = list.body.data.data.map((c: { id: string }) => c.id);
      expect(ids).not.toContain(id);
    });
  });

  describe('Public listing', () => {
    it('lists only published courses', async () => {
      await createCourse(true);

      const res = await http.get('/api/courses').expect(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.data)).toBe(true);
      for (const c of res.body.data.data) {
        expect(c.status).toBe('PUBLISHED');
      }
    });

    it('returns course detail by slug → 200 with plans', async () => {
      const { slug } = await createCourse(true);

      const res = await http.get(`/api/courses/${slug}`).expect(200);
      expect(res.body.data.slug).toBe(slug);
      expect(Array.isArray(res.body.data.plans)).toBe(true);
    });

    it('returns 404 for an invalid slug', async () => {
      await http.get('/api/courses/does-not-exist-slug').expect(404);
    });

    it('filters by category', async () => {
      const category = await prisma.category.findFirstOrThrow({
        select: { id: true },
      });

      const res = await http
        .get(`/api/courses?categoryId=${category.id}`)
        .expect(200);

      for (const c of res.body.data.data) {
        expect(c.category?.id ?? c.categoryId).toBe(category.id);
      }
    });

    it('searches by title', async () => {
      const res = await http.get('/api/courses?search=Python').expect(200);
      expect(res.body.data.data.length).toBeGreaterThan(0);
    });

    it('supports pagination', async () => {
      const res = await http
        .get('/api/courses?page=1&pageSize=3')
        .expect(200);

      expect(res.body.data.data.length).toBeLessThanOrEqual(3);
      expect(res.body.data.meta.page).toBe(1);
      expect(res.body.data.meta.pageSize).toBe(3);
    });
  });
});
