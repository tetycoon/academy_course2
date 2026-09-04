import { Test, TestingModule } from '@nestjs/testing';
import { Role } from '@prisma/client';
import { AuditLogService } from './audit-log.service';
import { PrismaService } from '../../prisma/prisma.service';

const mockPrismaService = {
  auditLog: {
    create: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
  },
};

describe('AuditLogService', () => {
  let service: AuditLogService;
  let prisma: typeof mockPrismaService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [AuditLogService, { provide: PrismaService, useValue: mockPrismaService }],
    }).compile();

    service = module.get<AuditLogService>(AuditLogService);
    prisma = module.get<PrismaService>(PrismaService) as unknown as typeof mockPrismaService;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('record', () => {
    it('should write an entry with the given fields', async () => {
      prisma.auditLog.create.mockResolvedValue({});

      await service.record({
        actorId: 'admin-1',
        actorRole: Role.ADMIN,
        actorEmail: 'admin@example.com',
        actorName: 'Admin',
        action: 'LOGIN_SUCCESS',
      });

      expect(prisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          actorId: 'admin-1',
          actorRole: Role.ADMIN,
          actorEmail: 'admin@example.com',
          actorName: 'Admin',
          action: 'LOGIN_SUCCESS',
          success: true,
        }),
      });
    });

    it('should default success to true when not provided', async () => {
      prisma.auditLog.create.mockResolvedValue({});

      await service.record({ action: 'LOGOUT' });

      expect(prisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ success: true, action: 'LOGOUT' }),
      });
    });

    it('should swallow write failures rather than throwing', async () => {
      prisma.auditLog.create.mockRejectedValue(new Error('db down'));

      await expect(service.record({ action: 'LOGIN_SUCCESS' })).resolves.toBeUndefined();
    });
  });

  describe('findAll', () => {
    it('should paginate with defaults', async () => {
      prisma.auditLog.findMany.mockResolvedValue([]);
      prisma.auditLog.count.mockResolvedValue(0);

      const result = await service.findAll({});

      expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 25 }),
      );
      expect(result.meta).toEqual({ total: 0, page: 1, pageSize: 25, pageCount: 0 });
    });

    it('should cap pageSize at 100', async () => {
      prisma.auditLog.findMany.mockResolvedValue([]);
      prisma.auditLog.count.mockResolvedValue(0);

      await service.findAll({ pageSize: 500 });

      expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 100 }),
      );
    });

    it('should filter by actorRole, action, and success', async () => {
      prisma.auditLog.findMany.mockResolvedValue([]);
      prisma.auditLog.count.mockResolvedValue(0);

      await service.findAll({ actorRole: Role.ADMIN, action: 'LOGIN_FAILED', success: false });

      expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { actorRole: Role.ADMIN, action: 'LOGIN_FAILED', success: false },
        }),
      );
    });

    it('should search across actor and action fields', async () => {
      prisma.auditLog.findMany.mockResolvedValue([]);
      prisma.auditLog.count.mockResolvedValue(0);

      await service.findAll({ search: 'sanjay' });

      const call = prisma.auditLog.findMany.mock.calls[0][0];
      expect(call.where.OR).toHaveLength(4);
    });
  });

  describe('distinctActions', () => {
    it('should return distinct action names', async () => {
      prisma.auditLog.findMany.mockResolvedValue([
        { action: 'LOGIN_SUCCESS' },
        { action: 'LOGOUT' },
      ]);

      const result = await service.distinctActions();

      expect(result).toEqual(['LOGIN_SUCCESS', 'LOGOUT']);
    });
  });
});
