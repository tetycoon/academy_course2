import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { MaterialType } from '@prisma/client';
import { MaterialsService } from './materials.service';
import { PrismaService } from '../../prisma/prisma.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';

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

const mockMaterial = {
  id: 'material-1',
  courseId: 'course-1',
  title: 'Syllabus',
  fileUrl: 'https://files.example.com/syllabus.pdf',
  type: MaterialType.PDF,
  fileSize: 204800,
  order: 1,
};

describe('MaterialsService', () => {
  let service: MaterialsService;
  let prisma: typeof mockPrismaService;
  let access: typeof mockEnrollmentAccessService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MaterialsService,
        { provide: PrismaService, useValue: mockPrismaService },
        {
          provide: EnrollmentAccessService,
          useValue: mockEnrollmentAccessService,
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
});
