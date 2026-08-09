import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { CategoriesService } from './categories.service';
import { PrismaService } from '../../prisma/prisma.service';

const mockPrismaService = {
  category: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
};

const mockCategory = {
  id: 'category-1',
  name: 'Programming',
  slug: 'programming',
  description: null,
  icon: null,
  deletedAt: null,
  _count: { courses: 0 },
};

describe('CategoriesService', () => {
  let service: CategoriesService;
  let prisma: typeof mockPrismaService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CategoriesService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<CategoriesService>(CategoriesService);
    prisma = module.get<PrismaService>(
      PrismaService,
    ) as unknown as typeof mockPrismaService;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a category using the provided slug', async () => {
      prisma.category.findUnique.mockResolvedValue(null);
      prisma.category.create.mockResolvedValue(mockCategory);

      const result = await service.create({ name: 'Programming', slug: 'programming' });

      expect(prisma.category.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            name: 'Programming',
            slug: 'programming',
          }),
        }),
      );
      expect(result.slug).toBe('programming');
    });

    it('should derive a slug from the name when not provided', async () => {
      prisma.category.findUnique.mockResolvedValue(null);
      prisma.category.create.mockResolvedValue({
        ...mockCategory,
        slug: 'web-development',
      });

      await service.create({ name: 'Web Development' });

      expect(prisma.category.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ slug: 'web-development' }),
        }),
      );
    });

    it('should throw ConflictException when the slug already exists', async () => {
      prisma.category.findUnique.mockResolvedValue(mockCategory);

      await expect(service.create({ name: 'Programming', slug: 'programming' }))
        .rejects.toThrow(ConflictException);
      expect(prisma.category.create).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should return non-deleted categories ordered by name', async () => {
      prisma.category.findMany.mockResolvedValue([mockCategory]);

      const result = await service.findAll();

      expect(prisma.category.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { deletedAt: null },
          orderBy: { name: 'asc' },
        }),
      );
      expect(result.meta.total).toBe(1);
    });
  });

  describe('findOne', () => {
    it('should return a category', async () => {
      prisma.category.findUnique.mockResolvedValue(mockCategory);

      const result = await service.findOne('category-1');

      expect(result.id).toBe('category-1');
    });

    it('should throw NotFoundException when soft-deleted', async () => {
      prisma.category.findUnique.mockResolvedValue({
        ...mockCategory,
        deletedAt: new Date(),
      });

      await expect(service.findOne('category-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.category.findUnique.mockResolvedValue(null);

      await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update an existing category', async () => {
      prisma.category.findUnique.mockResolvedValue(mockCategory);
      prisma.category.update.mockResolvedValue({ ...mockCategory, name: 'Coding' });

      const result = await service.update('category-1', { name: 'Coding' });

      expect(prisma.category.update).toHaveBeenCalledWith({
        where: { id: 'category-1' },
        data: { name: 'Coding' },
      });
      expect(result.name).toBe('Coding');
    });

    it('should throw ConflictException when changing to an existing slug', async () => {
      prisma.category.findUnique
        .mockResolvedValueOnce(mockCategory)
        .mockResolvedValueOnce({ ...mockCategory, id: 'category-2' });

      await expect(
        service.update('category-1', { slug: 'taken' }),
      ).rejects.toThrow(ConflictException);
      expect(prisma.category.update).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.category.findUnique.mockResolvedValue(null);

      await expect(service.update('missing', { name: 'X' })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('should soft-delete a category with no courses', async () => {
      prisma.category.findUnique.mockResolvedValue(mockCategory);
      prisma.category.update.mockResolvedValue({
        ...mockCategory,
        deletedAt: new Date(),
      });

      const result = await service.remove('category-1');

      expect(prisma.category.update).toHaveBeenCalledWith({
        where: { id: 'category-1' },
        data: { deletedAt: expect.any(Date) },
      });
      expect(result).toEqual({ message: 'Category deleted successfully' });
    });

    it('should throw ConflictException when the category has courses', async () => {
      prisma.category.findUnique.mockResolvedValue({
        ...mockCategory,
        _count: { courses: 3 },
      });

      await expect(service.remove('category-1')).rejects.toThrow(
        ConflictException,
      );
      expect(prisma.category.update).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.category.findUnique.mockResolvedValue(null);

      await expect(service.remove('missing')).rejects.toThrow(NotFoundException);
    });
  });
});
