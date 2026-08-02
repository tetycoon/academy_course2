import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { TrainersService } from './trainers.service';
import { PrismaService } from '../../prisma/prisma.service';

const mockPrismaService = {
  trainer: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
};

const mockTrainer = {
  id: 'trainer-1',
  name: 'Rajesh Kumar',
  deletedAt: null,
  _count: { courses: 2 },
};

const mockCreateDto = { name: 'Rajesh Kumar' };

describe('TrainersService', () => {
  let service: TrainersService;
  let prisma: typeof mockPrismaService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TrainersService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<TrainersService>(TrainersService);
    prisma = module.get<PrismaService>(
      PrismaService,
    ) as unknown as typeof mockPrismaService;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return non-deleted trainers ordered by name', async () => {
      prisma.trainer.findMany.mockResolvedValue([mockTrainer]);

      const result = await service.findAll();

      expect(result.data).toEqual([mockTrainer]);
      expect(result.meta).toEqual({ total: 1 });
      expect(prisma.trainer.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { deletedAt: null },
          orderBy: { name: 'asc' },
        }),
      );
    });

    it('should return an empty list when no trainers exist', async () => {
      prisma.trainer.findMany.mockResolvedValue([]);

      const result = await service.findAll();

      expect(result.data).toHaveLength(0);
      expect(result.meta.total).toBe(0);
    });
  });

  describe('findOne', () => {
    it('should return a trainer with published courses', async () => {
      prisma.trainer.findFirst.mockResolvedValue(mockTrainer);

      const result = await service.findOne('trainer-1');

      expect(result).toEqual(mockTrainer);
      expect(prisma.trainer.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'trainer-1', deletedAt: null },
        }),
      );
    });

    it('should throw NotFoundException when trainer does not exist', async () => {
      prisma.trainer.findFirst.mockResolvedValue(null);

      await expect(service.findOne('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('should create a trainer with the provided data', async () => {
      prisma.trainer.create.mockResolvedValue(mockTrainer);

      const result = await service.create(mockCreateDto);

      expect(prisma.trainer.create).toHaveBeenCalledWith({
        data: mockCreateDto,
      });
      expect(result).toEqual(mockTrainer);
    });
  });

  describe('update', () => {
    it('should update an existing trainer', async () => {
      prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
      prisma.trainer.update.mockResolvedValue({
        ...mockTrainer,
        specialization: 'Full Stack',
      });

      const result = await service.update('trainer-1', {
        specialization: 'Full Stack',
      });

      expect(prisma.trainer.update).toHaveBeenCalledWith({
        where: { id: 'trainer-1' },
        data: { specialization: 'Full Stack' },
      });
      expect(result.specialization).toBe('Full Stack');
    });

    it('should throw NotFoundException when trainer does not exist', async () => {
      prisma.trainer.findUnique.mockResolvedValue(null);

      await expect(
        service.update('missing', { name: 'New Name' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('should soft-delete the trainer by setting deletedAt', async () => {
      prisma.trainer.findUnique.mockResolvedValue(mockTrainer);
      prisma.trainer.update.mockResolvedValue({ ...mockTrainer });

      const result = await service.remove('trainer-1');

      const updateArgs = prisma.trainer.update.mock.calls[0][0];
      expect(updateArgs.where.id).toBe('trainer-1');
      expect(updateArgs.data.deletedAt).toBeInstanceOf(Date);
      expect(result).toEqual({ message: 'Trainer deleted successfully' });
    });

    it('should throw NotFoundException when trainer does not exist', async () => {
      prisma.trainer.findUnique.mockResolvedValue(null);

      await expect(service.remove('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
