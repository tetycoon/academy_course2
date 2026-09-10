import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';

export interface ActiveBlock {
  reason: string;
  automatic: boolean;
  expiresAt: Date | null;
}

export interface BlockActor {
  id: string;
  email: string;
  name: string;
  role: Role;
}

/**
 * Owns the `BlockedIp` table — the single source of truth for both automatic
 * (temporary, authentication-scoped) and manual admin blocks.
 *
 * Automatic blocks are ALWAYS given an expiry. A permanent block can only be
 * created deliberately by an admin, because a public IP routinely represents
 * many unrelated people (office Wi-Fi, NAT, VPN exits, mobile carrier CGNAT),
 * and a permanent automatic ban would take all of them offline.
 */
@Injectable()
export class BlockedIpsService {
  private readonly logger = new Logger(BlockedIpsService.name);

  constructor(
    private readonly prismaService: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  /**
   * Returns the active block for an address, or null. An expired block is
   * deleted and audited on the way through, so expiry is self-healing and
   * leaves an `IP_AUTH_BLOCK_EXPIRED` trail without needing a scheduled job.
   */
  async findActive(ipAddress: string): Promise<ActiveBlock | null> {
    const block = await this.prismaService.blockedIp.findUnique({ where: { ipAddress } });

    if (!block) {
      return null;
    }

    if (block.expiresAt && block.expiresAt <= new Date()) {
      await this.prismaService.blockedIp.deleteMany({ where: { id: block.id } });
      void this.auditLogService.record({
        action: 'IP_AUTH_BLOCK_EXPIRED',
        success: true,
        ipAddress: block.ipAddress,
        metadata: { reason: block.reason, automatic: block.automatic },
      });
      return null;
    }

    return { reason: block.reason, automatic: block.automatic, expiresAt: block.expiresAt };
  }

  /**
   * Creates or extends an automatic block. Never overwrites a manual block —
   * an admin decision outranks the detector.
   */
  async blockAutomatically(ipAddress: string, reason: string, durationMs: number) {
    const expiresAt = new Date(Date.now() + durationMs);
    const existing = await this.prismaService.blockedIp.findUnique({ where: { ipAddress } });

    if (existing && !existing.automatic) {
      return existing;
    }

    // Never shorten an in-flight block by re-detecting the same behaviour.
    if (existing?.expiresAt && existing.expiresAt > expiresAt) {
      return existing;
    }

    return this.prismaService.blockedIp.upsert({
      where: { ipAddress },
      create: { ipAddress, reason, automatic: true, expiresAt },
      update: { reason, automatic: true, expiresAt },
    });
  }

  async findAll(query: { page?: number; pageSize?: number; includeExpired?: boolean } = {}) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = Math.min(query.pageSize && query.pageSize > 0 ? query.pageSize : 25, 100);

    const where = query.includeExpired
      ? {}
      : { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] };

    const [data, total] = await Promise.all([
      this.prismaService.blockedIp.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prismaService.blockedIp.count({ where }),
    ]);

    return {
      data: data.map((block) => ({ ...block, active: !block.expiresAt || block.expiresAt > new Date() })),
      meta: { total, page, pageSize, pageCount: Math.ceil(total / pageSize) },
    };
  }

  async createManual(
    input: { ipAddress: string; reason: string; expiresInMinutes?: number },
    actor: BlockActor,
    context: { ipAddress?: string; userAgent?: string },
  ) {
    const ipAddress = input.ipAddress.trim().toLowerCase();

    if (!ipAddress) {
      throw new BadRequestException('An IP address is required');
    }

    // Blocking the caller's own address, or an address that resolves to the
    // reverse proxy, would lock administrators out of the application.
    if (context.ipAddress && ipAddress === context.ipAddress) {
      throw new BadRequestException('You cannot block the address you are currently connecting from');
    }

    const expiresAt = input.expiresInMinutes
      ? new Date(Date.now() + input.expiresInMinutes * 60 * 1000)
      : null;

    const block = await this.prismaService.blockedIp.upsert({
      where: { ipAddress },
      create: {
        ipAddress,
        reason: input.reason,
        automatic: false,
        expiresAt,
        createdById: actor.id,
        createdByEmail: actor.email,
      },
      update: {
        reason: input.reason,
        automatic: false,
        expiresAt,
        createdById: actor.id,
        createdByEmail: actor.email,
      },
    });

    void this.auditLogService.record({
      actorId: actor.id,
      actorRole: actor.role,
      actorEmail: actor.email,
      actorName: actor.name,
      action: 'ADMIN_IP_BLOCK_CREATED',
      resourceType: 'blocked-ip',
      resourceId: block.id,
      success: true,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata: {
        blockedIp: ipAddress,
        reason: input.reason,
        permanent: expiresAt === null,
        expiresAt: expiresAt?.toISOString() ?? null,
      },
    });

    this.logger.warn(`Admin ${actor.email} blocked authentication from ${ipAddress}`);
    return block;
  }

  async remove(id: string, actor: BlockActor, context: { ipAddress?: string; userAgent?: string }) {
    const block = await this.prismaService.blockedIp.findUnique({ where: { id } });

    if (!block) {
      throw new NotFoundException('Blocked IP not found');
    }

    await this.prismaService.blockedIp.delete({ where: { id } });

    void this.auditLogService.record({
      actorId: actor.id,
      actorRole: actor.role,
      actorEmail: actor.email,
      actorName: actor.name,
      action: 'ADMIN_IP_BLOCK_REMOVED',
      resourceType: 'blocked-ip',
      resourceId: id,
      success: true,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata: { blockedIp: block.ipAddress, wasAutomatic: block.automatic },
    });

    this.logger.log(`Admin ${actor.email} unblocked authentication from ${block.ipAddress}`);
    return { message: 'IP unblocked successfully' };
  }
}
