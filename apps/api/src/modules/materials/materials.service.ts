import { Injectable, NotFoundException, Logger, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { MaterialType, Prisma } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import { R2StorageService } from '../storage/r2-storage.service';
import { InitiateMaterialR2UploadDto } from './dto/initiate-r2-upload.dto';
import { createHmac, timingSafeEqual } from 'crypto';
import { resolveMediaTokenSecret } from '../../common/services/media-token-secret';
import { basename, join } from 'path';
import { PrismaService } from '../../prisma/prisma.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';
import { CreateMaterialDto } from './dto/create-material.dto';
import { UpdateMaterialDto } from './dto/update-material.dto';

import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class MaterialsService {
  private readonly logger = new Logger(MaterialsService.name);

  constructor(
    private prismaService: PrismaService,
    private enrollmentAccessService: EnrollmentAccessService,
    private configService: ConfigService,
    private r2StorageService: R2StorageService,
    private notificationsService: NotificationsService,
  ) {}

  async create(dto: CreateMaterialDto) {
    const course = await this.prismaService.course.findFirst({
      where: { id: dto.courseId, deletedAt: null },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    const material = await this.prismaService.material.create({
      data: {
        courseId: dto.courseId,
        title: dto.title,
        fileUrl: dto.fileUrl,
        type: dto.type ?? this.detectType(dto.fileUrl),
        fileSize: dto.fileSize,
        order: dto.order ?? 0,
        moduleName: dto.moduleName,
      },
    });

    this.logger.log(`Material created: ${material.title}`);

    // Asynchronously dispatch content notification to enrolled students
    this.notificationsService
      .sendCourseContentAdded({
        courseId: material.courseId,
        contentType: 'MATERIAL',
        contentId: material.id,
        contentTitle: material.title,
      })
      .catch((err) => {
        this.logger.warn(
          `Failed to dispatch material content notification: ${(err as Error).message}`,
        );
      });

    return this.toSafeMaterial(material, true);
  }

  async findByCourse(courseId: string, customerId?: string) {
    const course = await this.prismaService.course.findFirst({
      where: { id: courseId, deletedAt: null },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    if (customerId) {
      await this.enrollmentAccessService.assertEnrolled(customerId, courseId);
    }

    const materials = await this.prismaService.material.findMany({
      where: { courseId },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    });

    // Learners obtain private files through GET /materials/:id/download.
    return materials.map((material) => this.toSafeMaterial(material, !customerId));
  }

  async getDownload(id: string, customerId: string) {
    const material = await this.prismaService.material.findFirst({
      where: { id },
      include: {
        course: { select: { id: true, title: true } },
      },
    });

    if (!material) {
      throw new NotFoundException('Material not found');
    }

    await this.enrollmentAccessService.assertEnrolled(customerId, material.courseId);

    if (material.uploadStatus !== 'READY') throw new NotFoundException('Material not available');
    return {
      fileUrl: material.r2ObjectKey ? await this.r2StorageService.signedDownload(material.r2ObjectKey) : this.protectedUrl(material, customerId),
      title: material.title,
      type: material.type,
      fileSize: material.fileSize,
      courseId: material.courseId,
      courseTitle: material.course.title,
    };
  }

  async findAll(query: { courseId?: string; search?: string } = {}) {
    const where: Prisma.MaterialWhereInput = {};

    if (query.courseId) {
      where.courseId = query.courseId;
    }

    if (query.search) {
      where.title = { contains: query.search, mode: 'insensitive' };
    }

    const materials = await this.prismaService.material.findMany({
      where,
      include: {
        course: { select: { id: true, title: true } },
      },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    });

    return {
      data: materials.map((material) => this.toSafeMaterial(material, true)),
      meta: { total: materials.length },
    };
  }

  async findOne(id: string) {
    const material = await this.prismaService.material.findFirst({
      where: { id },
      include: {
        course: { select: { id: true, title: true } },
      },
    });

    if (!material) {
      throw new NotFoundException('Material not found');
    }

    return this.toSafeMaterial(material, true);
  }

  async update(id: string, dto: UpdateMaterialDto) {
    await this.ensureExists(id);

    const updated = await this.prismaService.material.update({
      where: { id },
      data: {
        title: dto.title,
        fileUrl: dto.fileUrl,
        type: dto.type,
        fileSize: dto.fileSize,
        order: dto.order,
        moduleName: dto.moduleName,
      },
    });

    this.logger.log(`Material updated: ${updated.title}`);
    return this.toSafeMaterial(updated, true);
  }

  async remove(id: string) {
    const material = await this.ensureExists(id);
    if (material.r2ObjectKey) {
      try {
        await this.r2StorageService.remove(material.r2ObjectKey);
      } catch {
        throw new BadRequestException('Private media deletion failed');
      }
    }
    try {
      await this.prismaService.material.delete({ where: { id } });
    } catch {
      if (material.r2ObjectKey) {
        await this.prismaService.material.update({
          where: { id },
          data: { uploadStatus: 'FAILED' },
        }).catch(() => undefined);
      }
      throw new BadRequestException('Material deletion could not be completed');
    }

    this.logger.log(`Material deleted: ${id}`);
    return { message: 'Material deleted successfully' };
  }

  private detectType(fileUrl: string): MaterialType {
    const extension = fileUrl.split('.').pop()?.toLowerCase() ?? '';

    switch (extension) {
      case 'pdf':
        return MaterialType.PDF;
      case 'doc':
      case 'docx':
        return MaterialType.DOC;
      case 'zip':
      case 'rar':
      case '7z':
        return MaterialType.ZIP;
      default:
        return MaterialType.LINK;
    }
  }

  private async ensureExists(id: string) {
    const material = await this.prismaService.material.findUnique({
      where: { id },
    });

    if (!material) {
      throw new NotFoundException('Material not found');
    }

    return material;
  }

  async initiateR2Upload(dto: InitiateMaterialR2UploadDto) {
    if (!['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','text/plain'].includes(dto.mimeType) || !/\.(pdf|doc|docx|txt)$/i.test(dto.filename)) throw new BadRequestException('Unsupported material file');
    const course = await this.prismaService.course.findFirst({ where: { id: dto.courseId, deletedAt: null } });
    if (!course) throw new NotFoundException('Course not found');
    const key = this.r2StorageService.createMaterialKey(dto.courseId, dto.filename.slice(dto.filename.lastIndexOf('.')));
    const uploadUrl = await this.r2StorageService.signedUpload(key, dto.mimeType, dto.fileSize);
    const material = await this.prismaService.material.create({ data: { courseId: dto.courseId, title: dto.title, fileUrl: '', r2ObjectKey: key, uploadStatus: 'PENDING', uploadMimeType: dto.mimeType, fileSize: dto.fileSize, order: dto.order ?? 0, type: this.detectType(dto.filename), moduleName: dto.moduleName } });
    return { materialId: material.id, uploadUrl, expiresIn: 300 };
  }
  async completeR2Upload(id: string) {
    const material = await this.prismaService.material.findUnique({ where: { id } });
    if (!material?.r2ObjectKey) throw new NotFoundException('Upload not found');
    if (material.uploadStatus === 'READY') {
      // Re-attempt notification dispatch safely (idempotent at DB level via composite key)
      this.notificationsService
        .sendCourseContentAdded({
          courseId: material.courseId,
          contentType: 'MATERIAL',
          contentId: material.id,
          contentTitle: material.title,
        })
        .catch((err) => {
          this.logger.warn(
            `Failed to retry R2 material content notification: ${(err as Error).message}`,
          );
        });
      return { id, status: 'READY' };
    }
    try {
      const object = await this.r2StorageService.head(material.r2ObjectKey);
      const actualContentType = object.ContentType?.split(';', 1)[0]?.toLowerCase();
      if (object.ContentLength !== material.fileSize || actualContentType !== material.uploadMimeType?.toLowerCase()) {
        throw new Error('Object metadata mismatch');
      }
      const prefix = await this.r2StorageService.readPrefix(material.r2ObjectKey, 16);
      if (!this.isExpectedMaterialSignature(prefix, material.uploadMimeType)) {
        throw new Error('Object signature mismatch');
      }
    } catch {
      await this.prismaService.material.update({ where: { id }, data: { uploadStatus: 'FAILED' } });
      throw new BadRequestException('Upload verification failed');
    }
    const updated = await this.prismaService.material.update({ where: { id }, data: { uploadStatus: 'READY' } });

    // Asynchronously dispatch content notification to enrolled students now that material is READY
    this.notificationsService
      .sendCourseContentAdded({
        courseId: updated.courseId,
        contentType: 'MATERIAL',
        contentId: updated.id,
        contentTitle: updated.title,
      })
      .catch((err) => {
        this.logger.warn(
          `Failed to dispatch R2 material content notification: ${(err as Error).message}`,
        );
      });

    return { id: updated.id, status: updated.uploadStatus };
  }

  async retryR2Upload(id: string) {
    const material = await this.prismaService.material.findUnique({ where: { id } });
    if (!material?.r2ObjectKey || !material.uploadMimeType || !material.fileSize) {
      throw new NotFoundException('Upload not found');
    }
    if (material.uploadStatus === 'READY') {
      return { materialId: material.id, status: 'READY' as const };
    }
    const uploadUrl = await this.r2StorageService.signedUpload(
      material.r2ObjectKey,
      material.uploadMimeType,
      material.fileSize,
    );
    await this.prismaService.material.update({
      where: { id },
      data: { uploadStatus: 'PENDING' },
    });
    return { materialId: material.id, uploadUrl, expiresIn: 300 };
  }

  async localStreamPath(id: string, token: string) {
    const payload = this.verifyMediaToken(token, id);
    const material = await this.prismaService.material.findUnique({ where: { id } });

    if (!material || !this.isLocalUpload(material.fileUrl)) {
      throw new NotFoundException('Material not found');
    }

    await this.enrollmentAccessService.assertEnrolled(payload.customerId, material.courseId);
    return join(process.cwd(), 'uploads', 'files', basename(material.fileUrl));
  }

  private protectedUrl(material: { id: string; fileUrl: string }, customerId: string) {
    if (!this.isLocalUpload(material.fileUrl)) {
      return material.fileUrl;
    }

    const expiresAt = Date.now() + 5 * 60 * 1000;
    const payload = `${material.id}.${customerId}.${expiresAt}`;
    const signature = createHmac('sha256', resolveMediaTokenSecret(this.configService))
      .update(payload)
      .digest('base64url');
    return `/api/materials/${material.id}/stream?token=${encodeURIComponent(`${payload}.${signature}`)}`;
  }

  private verifyMediaToken(token: string, materialId: string) {
    const parts = token?.split('.') ?? [];
    if (parts.length !== 4 || parts[0] !== materialId) {
      throw new UnauthorizedException('Invalid material link');
    }

    const [id, customerId, expiresAtRaw, signature] = parts;
    const expiresAt = Number(expiresAtRaw);
    if (!Number.isSafeInteger(expiresAt) || expiresAt < Date.now()) {
      throw new UnauthorizedException('Material link has expired');
    }

    const expected = createHmac('sha256', resolveMediaTokenSecret(this.configService))
      .update(`${id}.${customerId}.${expiresAtRaw}`)
      .digest('base64url');
    const actual = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expected);
    if (actual.length !== expectedBuffer.length || !timingSafeEqual(actual, expectedBuffer)) {
      throw new UnauthorizedException('Invalid material link');
    }

    return { customerId };
  }

  private isLocalUpload(fileUrl: string) {
    return fileUrl.startsWith('/uploads/files/');
  }

  private isExpectedMaterialSignature(prefix: Buffer, mimeType: string | null) {
    switch (mimeType) {
      case 'application/pdf':
        return prefix.subarray(0, 5).toString('ascii') === '%PDF-';
      case 'application/msword':
        return prefix.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
      case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
        return prefix.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
      case 'text/plain':
        return !prefix.subarray(0, 16).includes(0);
      default:
        return false;
    }
  }

  private toSafeMaterial<
    T extends { r2ObjectKey: string | null; fileUrl: string },
  >(
    material: T,
    includeLegacyUrl = false,
  ): Omit<T, 'r2ObjectKey' | 'fileUrl'> & { fileUrl?: string; isR2Backed: boolean } {
    const { r2ObjectKey, fileUrl, ...safeMaterial } = material;
    return {
      ...safeMaterial,
      ...(includeLegacyUrl && !r2ObjectKey ? { fileUrl } : {}),
      isR2Backed: Boolean(r2ObjectKey),
    } as Omit<T, 'r2ObjectKey' | 'fileUrl'> & { fileUrl?: string; isR2Backed: boolean };
  }
}
