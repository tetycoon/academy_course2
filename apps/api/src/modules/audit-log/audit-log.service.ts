import { Injectable, Logger } from '@nestjs/common';
import { Role, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export interface RecordAuditLogInput {
  actorId?: string | null;
  actorRole?: Role | null;
  actorEmail?: string | null;
  actorName?: string | null;
  action: string;
  method?: string | null;
  path?: string | null;
  resourceType?: string | null;
  resourceId?: string | null;
  statusCode?: number | null;
  success?: boolean;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown> | null;
}

@Injectable()
export class AuditLogService {
  private readonly logger = new Logger(AuditLogService.name);

  constructor(private readonly prismaService: PrismaService) {}

  async record(input: RecordAuditLogInput) {
    try {
      await this.prismaService.auditLog.create({
        data: {
          actorId: input.actorId ?? null,
          actorRole: input.actorRole ?? null,
          actorEmail: input.actorEmail ?? null,
          actorName: input.actorName ?? null,
          action: input.action,
          method: input.method ?? null,
          path: input.path ?? null,
          resourceType: input.resourceType ?? null,
          resourceId: input.resourceId ?? null,
          statusCode: input.statusCode ?? null,
          success: input.success ?? true,
          ipAddress: input.ipAddress ?? null,
          userAgent: input.userAgent ?? null,
          metadata: (input.metadata as Prisma.InputJsonValue) ?? undefined,
        },
      });
    } catch (error) {
      // An audit log write must never take down the request it's observing.
      this.logger.warn(`Failed to record audit log: ${(error as Error).message}`);
    }
  }

  async findAll(query: {
    page?: number;
    pageSize?: number;
    actorRole?: Role;
    action?: string;
    success?: boolean;
    search?: string;
    from?: string;
    to?: string;
  }) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = Math.min(query.pageSize && query.pageSize > 0 ? query.pageSize : 25, 100);

    const where = {
      ...(query.actorRole ? { actorRole: query.actorRole } : {}),
      ...(query.action ? { action: query.action } : {}),
      ...(query.success !== undefined ? { success: query.success } : {}),
      ...(query.search
        ? {
            OR: [
              { actorEmail: { contains: query.search, mode: 'insensitive' as const } },
              { actorName: { contains: query.search, mode: 'insensitive' as const } },
              { action: { contains: query.search, mode: 'insensitive' as const } },
              { path: { contains: query.search, mode: 'insensitive' as const } },
            ],
          }
        : {}),
      ...(query.from || query.to
        ? {
            createdAt: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {}),
    };

    const [data, total] = await Promise.all([
      this.prismaService.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prismaService.auditLog.count({ where }),
    ]);

    return {
      data,
      meta: { total, page, pageSize, pageCount: Math.ceil(total / pageSize) },
    };
  }

  async distinctActions() {
    const rows = await this.prismaService.auditLog.findMany({
      distinct: ['action'],
      select: { action: true },
      orderBy: { action: 'asc' },
    });
    return rows.map((row) => row.action);
  }
}
