import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { MaterialType, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';
import { CreateMaterialDto } from './dto/create-material.dto';
import { UpdateMaterialDto } from './dto/update-material.dto';

@Injectable()
export class MaterialsService {
  private readonly logger = new Logger(MaterialsService.name);

  constructor(
    private prismaService: PrismaService,
    private enrollmentAccessService: EnrollmentAccessService,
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
      },
    });

    this.logger.log(`Material created: ${material.title}`);
    return material;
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

    return materials;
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

    return {
      fileUrl: material.fileUrl,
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
      data: materials,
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

    return material;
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
      },
    });

    this.logger.log(`Material updated: ${updated.title}`);
    return updated;
  }

  async remove(id: string) {
    await this.ensureExists(id);

    await this.prismaService.material.delete({ where: { id } });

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
}
