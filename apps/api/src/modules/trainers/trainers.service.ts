import {
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateTrainerDto } from './dto/create-trainer.dto';
import { UpdateTrainerDto } from './dto/update-trainer.dto';

const TRAINER_INCLUDE = {
  _count: { select: { courses: { where: { deletedAt: null } } } },
} satisfies Prisma.TrainerInclude;

@Injectable()
export class TrainersService {
  private readonly logger = new Logger(TrainersService.name);

  constructor(private prismaService: PrismaService) {}

  async findAll() {
    const trainers = await this.prismaService.trainer.findMany({
      where: { deletedAt: null },
      include: TRAINER_INCLUDE,
      orderBy: { name: 'asc' },
    });

    return {
      data: trainers,
      meta: { total: trainers.length },
    };
  }

  async findOne(id: string) {
    const trainer = await this.prismaService.trainer.findFirst({
      where: { id, deletedAt: null },
      include: {
        ...TRAINER_INCLUDE,
        courses: {
          where: { deletedAt: null, status: 'PUBLISHED' },
          select: {
            id: true,
            title: true,
            slug: true,
            banner: true,
            duration: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!trainer) {
      throw new NotFoundException('Trainer not found');
    }

    return trainer;
  }

  async create(dto: CreateTrainerDto) {
    const trainer = await this.prismaService.trainer.create({ data: dto });
    this.logger.log(`Trainer created: ${trainer.name}`);
    return trainer;
  }

  async update(id: string, dto: UpdateTrainerDto) {
    await this.ensureExists(id);

    const updated = await this.prismaService.trainer.update({
      where: { id },
      data: dto,
    });

    this.logger.log(`Trainer updated: ${updated.name}`);
    return updated;
  }

  async remove(id: string) {
    await this.ensureExists(id);

    await this.prismaService.trainer.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    this.logger.log(`Trainer soft-deleted: ${id}`);
    return { message: 'Trainer deleted successfully' };
  }

  private async ensureExists(id: string) {
    const trainer = await this.prismaService.trainer.findUnique({
      where: { id },
    });

    if (!trainer || trainer.deletedAt) {
      throw new NotFoundException('Trainer not found');
    }

    return trainer;
  }
}
