import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { MaterialType } from '@prisma/client';
import { MaterialsService } from './materials.service';
import { PrismaService } from '../../prisma/prisma.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';
import { ConfigService } from '@nestjs/config';
import { R2StorageService } from '../storage/r2-storage.service';
import { NotificationsService } from '../notifications/notifications.service';

const mockPrismaService = {
  course: {
    findFirst: jest.fn(),
  },
  material: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
};

const mockEnrollmentAccessService = {
  assertEnrolled: jest.fn(() => Promise.resolve({ id: 'enrollment-1' })),
};

const mockR2StorageService = {
  createMaterialKey: jest.fn(() => 'courses/course-1/materials/random.pdf'),
  signedUpload: jest.fn(() => Promise.resolve('https://signed-upload.example')),
  signedDownload: jest.fn(() => Promise.resolve('https://signed-download.example')),
  head: jest.fn(),
  readPrefix: jest.fn(),
  remove: jest.fn(() => Promise.resolve()),
};

const mockMaterial = {
  id: 'material-1',
  courseId: 'course-1',
  title: 'Syllabus',
  fileUrl: 'https://files.example.com/syllabus.pdf',
  type: MaterialType.PDF,
  fileSize: 204800,
  order: 1,
  r2ObjectKey: null,
  uploadStatus: 'READY',
};

describe('MaterialsService', () => {
  let service: MaterialsService;
  let prisma: typeof mockPrismaService;
  let access: typeof mockEnrollmentAccessService;
  let notifications: { sendCourseContentAdded: jest.Mock };

  beforeEach(async () => {
    jest.clearAllMocks();

    notifications = {
      sendCourseContentAdded: jest.fn(() => Promise.resolve({ count: 1 })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MaterialsService,
        { provide: PrismaService, useValue: mockPrismaService },
        {
          provide: EnrollmentAccessService,
          useValue: mockEnrollmentAccessService,
        },
        { provide: ConfigService, useValue: { getOrThrow: jest.fn(() => 'test-secret') } },
        { provide: R2StorageService, useValue: mockR2StorageService },
        {
          provide: NotificationsService,
          useValue: notifications,
        },
      ],
    }).compile();

    service = module.get<MaterialsService>(MaterialsService);
    prisma = module.get<PrismaService>(
      PrismaService,
    ) as unknown as typeof mockPrismaService;
    access = module.get<EnrollmentAccessService>(
      EnrollmentAccessService,
    ) as unknown as typeof mockEnrollmentAccessService;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a material and infer the type from the file extension', async () => {
      prisma.course.findFirst.mockResolvedValue({ id: 'course-1', deletedAt: null });
      prisma.material.create.mockResolvedValue(mockMaterial);

      const result = await service.create({
        courseId: 'course-1',
        title: 'Syllabus',
        fileUrl: 'https://files.example.com/syllabus.pdf',
      });

      expect(prisma.material.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: MaterialType.PDF,
            order: 0,
          }),
        }),
      );
      expect(result.id).toBe('material-1');
    });

    it('should throw NotFoundException when the course does not exist', async () => {
      prisma.course.findFirst.mockResolvedValue(null);

      await expect(
        service.create({
          courseId: 'course-1',
          title: 'Syllabus',
          fileUrl: 'https://files.example.com/syllabus.pdf',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findByCourse', () => {
    it('should return materials for an existing course', async () => {
      prisma.course.findFirst.mockResolvedValue({ id: 'course-1', deletedAt: null });
      prisma.material.findMany.mockResolvedValue([mockMaterial]);

      const result = await service.findByCourse('course-1');

      expect(prisma.material.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { courseId: 'course-1' },
          orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
        }),
      );
      expect(result).toHaveLength(1);
    });

    it('should assert enrollment when a customerId is provided', async () => {
      prisma.course.findFirst.mockResolvedValue({ id: 'course-1', deletedAt: null });
      prisma.material.findMany.mockResolvedValue([]);

      await service.findByCourse('course-1', 'customer-1');

      expect(access.assertEnrolled).toHaveBeenCalledWith('customer-1', 'course-1');
    });

    it('should throw NotFoundException when the course does not exist', async () => {
      prisma.course.findFirst.mockResolvedValue(null);

      await expect(service.findByCourse('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getDownload', () => {
    it('should return download details after asserting enrollment', async () => {
      prisma.material.findFirst.mockResolvedValue({
        ...mockMaterial,
        course: { id: 'course-1', title: 'Web Dev' },
      });

      const result = await service.getDownload('material-1', 'customer-1');

      expect(access.assertEnrolled).toHaveBeenCalledWith('customer-1', 'course-1');
      expect(result).toEqual(
        expect.objectContaining({
          fileUrl: 'https://files.example.com/syllabus.pdf',
          courseTitle: 'Web Dev',
        }),
      );
    });

    it('should throw NotFoundException when the material does not exist', async () => {
      prisma.material.findFirst.mockResolvedValue(null);

      await expect(
        service.getDownload('missing', 'customer-1'),
      ).rejects.toThrow(NotFoundException);
      expect(access.assertEnrolled).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should return materials with course filter and search', async () => {
      prisma.material.findMany.mockResolvedValue([mockMaterial]);

      const result = await service.findAll({ courseId: 'course-1', search: 'Syllabus' });

      expect(prisma.material.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            courseId: 'course-1',
            title: { contains: 'Syllabus', mode: 'insensitive' },
          },
        }),
      );
      expect(result.meta.total).toBe(1);
    });
  });

  describe('findOne', () => {
    it('should return a material', async () => {
      prisma.material.findFirst.mockResolvedValue(mockMaterial);

      const result = await service.findOne('material-1');

      expect(result.id).toBe('material-1');
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.material.findFirst.mockResolvedValue(null);

      await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update an existing material', async () => {
      prisma.material.findUnique.mockResolvedValue(mockMaterial);
      prisma.material.update.mockResolvedValue({ ...mockMaterial, title: 'Updated Syllabus' });

      const result = await service.update('material-1', { title: 'Updated Syllabus' });

      expect(prisma.material.update).toHaveBeenCalledWith({
        where: { id: 'material-1' },
        data: expect.objectContaining({ title: 'Updated Syllabus' }),
      });
      expect(result.title).toBe('Updated Syllabus');
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.material.findUnique.mockResolvedValue(null);

      await expect(service.update('missing', { title: 'X' })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('should delete an existing material', async () => {
      prisma.material.findUnique.mockResolvedValue(mockMaterial);
      prisma.material.delete.mockResolvedValue(mockMaterial);

      const result = await service.remove('material-1');

      expect(prisma.material.delete).toHaveBeenCalledWith({ where: { id: 'material-1' } });
      expect(result).toEqual({ message: 'Material deleted successfully' });
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.material.findUnique.mockResolvedValue(null);

      await expect(service.remove('missing')).rejects.toThrow(NotFoundException);
    });
  });

  describe('private R2 lifecycle', () => {
    it('creates exactly one pending material record from server-generated storage data', async () => {
      prisma.course.findFirst.mockResolvedValue({ id: 'course-1', deletedAt: null });
      prisma.material.create.mockResolvedValue({ ...mockMaterial, r2ObjectKey: 'courses/course-1/materials/random.pdf', uploadStatus: 'PENDING' });

      const result = await service.initiateR2Upload({
        courseId: 'course-1', title: 'Private notes', filename: 'notes.pdf',
        mimeType: 'application/pdf', fileSize: 1024,
      });

      expect(result).toEqual(expect.objectContaining({ materialId: 'material-1' }));
      expect(prisma.material.create).toHaveBeenCalledTimes(1);
      expect(prisma.material.create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ r2ObjectKey: 'courses/course-1/materials/random.pdf', uploadStatus: 'PENDING' }),
      }));
    });

    it('marks a verified pending material READY and permits idempotent completion', async () => {
      const pending = { ...mockMaterial, r2ObjectKey: 'courses/course-1/materials/random.pdf', uploadStatus: 'PENDING', uploadMimeType: 'application/pdf', fileSize: 1024 };
      prisma.material.findUnique.mockResolvedValueOnce(pending).mockResolvedValueOnce({ ...pending, uploadStatus: 'READY' });
      mockR2StorageService.head.mockResolvedValue({ ContentLength: 1024, ContentType: 'application/pdf' });
      mockR2StorageService.readPrefix.mockResolvedValue(Buffer.from('%PDF-1.7'));
      prisma.material.update.mockResolvedValue({ ...pending, uploadStatus: 'READY' });

      await expect(service.completeR2Upload('material-1')).resolves.toEqual({ id: 'material-1', status: 'READY' });
      expect(notifications.sendCourseContentAdded).toHaveBeenCalledWith({
        courseId: 'course-1',
        contentType: 'MATERIAL',
        contentId: 'material-1',
        contentTitle: 'Syllabus',
      });

      // Second call for already READY material safely retries notification dispatch
      notifications.sendCourseContentAdded.mockClear();
      await expect(service.completeR2Upload('material-1')).resolves.toEqual({ id: 'material-1', status: 'READY' });
      expect(notifications.sendCourseContentAdded).toHaveBeenCalledWith({
        courseId: 'course-1',
        contentType: 'MATERIAL',
        contentId: 'material-1',
        contentTitle: 'Syllabus',
      });
    });

    it('does not trigger notification when R2 material verification fails', async () => {
      const pending = { ...mockMaterial, r2ObjectKey: 'courses/course-1/materials/random.pdf', uploadStatus: 'PENDING', uploadMimeType: 'application/pdf', fileSize: 1024 };
      prisma.material.findUnique.mockReset();
      prisma.material.findUnique.mockResolvedValue(pending);
      mockR2StorageService.head.mockRejectedValue(new Error('Corrupt object'));

      await expect(service.completeR2Upload('material-1')).rejects.toThrow('Upload verification failed');
      expect(notifications.sendCourseContentAdded).not.toHaveBeenCalled();
    });

    it('does not fail completeR2Upload if notification dispatch fails', async () => {
      const pending = { ...mockMaterial, r2ObjectKey: 'courses/course-1/materials/random.pdf', uploadStatus: 'PENDING', uploadMimeType: 'application/pdf', fileSize: 1024 };
      prisma.material.findUnique.mockReset();
      prisma.material.findUnique.mockResolvedValue(pending);
      mockR2StorageService.head.mockResolvedValue({ ContentLength: 1024, ContentType: 'application/pdf' });
      mockR2StorageService.readPrefix.mockResolvedValue(Buffer.from('%PDF-1.7'));
      prisma.material.update.mockResolvedValue({ ...pending, uploadStatus: 'READY' });
      notifications.sendCourseContentAdded.mockRejectedValue(new Error('Notification failure'));

      await expect(service.completeR2Upload('material-1')).resolves.toEqual({ id: 'material-1', status: 'READY' });
    });

    it('only issues a signed URL for a READY R2 material after enrollment is checked', async () => {
      prisma.material.findFirst.mockResolvedValue({
        ...mockMaterial,
        r2ObjectKey: 'courses/course-1/materials/random.pdf',
        uploadStatus: 'READY',
        course: { id: 'course-1', title: 'Web Dev' },
      });
      mockR2StorageService.signedDownload.mockResolvedValue('https://signed-download.example');

      await expect(service.getDownload('material-1', 'customer-1')).resolves.toEqual(expect.objectContaining({ fileUrl: 'https://signed-download.example' }));
      expect(access.assertEnrolled).toHaveBeenCalledWith('customer-1', 'course-1');
    });

    it('rejects PENDING R2 materials before signed URL generation', async () => {
      prisma.material.findFirst.mockResolvedValue({
        ...mockMaterial,
        r2ObjectKey: 'courses/course-1/materials/random.pdf',
        uploadStatus: 'PENDING',
        course: { id: 'course-1', title: 'Web Dev' },
      });
      await expect(service.getDownload('material-1', 'customer-1')).rejects.toThrow(NotFoundException);
      expect(mockR2StorageService.signedDownload).not.toHaveBeenCalled();
    });

    it('does not expose private R2 object keys to learners', async () => {
      prisma.course.findFirst.mockResolvedValue({ id: 'course-1', deletedAt: null });
      prisma.material.findMany.mockResolvedValue([
        { ...mockMaterial, r2ObjectKey: 'courses/course-1/materials/random.pdf' },
      ]);

      const [result] = await service.findByCourse('course-1', 'customer-1');
      expect(result).toEqual(expect.objectContaining({ isR2Backed: true }));
      expect(result).not.toHaveProperty('r2ObjectKey');
      expect(result).not.toHaveProperty('fileUrl');
    });
  });
});
