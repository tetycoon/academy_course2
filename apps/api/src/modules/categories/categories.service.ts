import {
  Injectable,
  NotFoundException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
  private readonly logger = new Logger(CategoriesService.name);

  constructor(private prismaService: PrismaService) {}

  async create(dto: CreateCategoryDto) {
    const slug = dto.slug || dto.name.toLowerCase().replace(/\s+/g, '-');

    const existing = await this.prismaService.category.findUnique({
      where: { slug },
    });

    if (existing) {
      throw new ConflictException('Category slug already exists');
    }

    const category = await this.prismaService.category.create({
      data: {
        name: dto.name,
        slug,
        description: dto.description,
        icon: dto.icon,
        parentId: dto.parentId,
      },
    });

    this.logger.log(`Category created: ${category.name}`);
    return category;
  }

  async findAll() {
    const categories = await this.prismaService.category.findMany({
      include: {
        _count: {
          select: { courses: true },
        },
        children: {
          include: {
            _count: {
              select: { courses: true },
            },
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    return {
      data: categories,
      meta: {
        total: categories.length,
      },
    };
  }

  async findOne(id: string) {
    const category = await this.prismaService.category.findUnique({
      where: { id },
      include: {
        _count: {
          select: { courses: true },
        },
        parent: {
          select: { id: true, name: true, slug: true },
        },
        children: {
          include: {
            _count: {
              select: { courses: true },
            },
          },
        },
      },
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    return category;
  }

  async update(id: string, dto: UpdateCategoryDto) {
    const category = await this.prismaService.category.findUnique({
      where: { id },
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    if (dto.slug && dto.slug !== category.slug) {
      const existing = await this.prismaService.category.findUnique({
        where: { slug: dto.slug },
      });

      if (existing) {
        throw new ConflictException('Category slug already exists');
      }
    }

    const updated = await this.prismaService.category.update({
      where: { id },
      data: dto,
    });

    this.logger.log(`Category updated: ${updated.name}`);
    return updated;
  }

  async remove(id: string) {
    const category = await this.prismaService.category.findUnique({
      where: { id },
      include: {
        _count: {
          select: { courses: true },
        },
      },
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    if (category._count.courses > 0) {
      throw new ConflictException(
        'Cannot delete category with associated courses',
      );
    }

    await this.prismaService.category.delete({
      where: { id },
    });

    this.logger.log(`Category deleted: ${category.name}`);
    return { message: 'Category deleted successfully' };
  }
}
