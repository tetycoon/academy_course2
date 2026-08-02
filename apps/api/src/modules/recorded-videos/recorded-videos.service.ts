import {
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateRecordedVideoDto } from './dto/create-recorded-video.dto';
import { UpdateRecordedVideoDto } from './dto/update-recorded-video.dto';

@Injectable()
export class RecordedVideosService {
  private readonly logger = new Logger(RecordedVideosService.name);

  constructor(private prismaService: PrismaService) {}

  async create(dto: CreateRecordedVideoDto) {
    const course = await this.prismaService.course.findUnique({
      where: { id: dto.courseId },
    });

    if (!course || course.deletedAt) {
      throw new NotFoundException('Course not found');
    }

    const video = await this.prismaService.recordedVideo.create({
      data: {
        courseId: dto.courseId,
        moduleName: dto.moduleName,
        title: dto.title,
        videoUrl: dto.videoUrl,
        duration: dto.duration,
        order: dto.order ?? 0,
        isFree: dto.isFree ?? false,
      },
    });

    this.logger.log(`Recorded video created: ${video.title}`);
    return video;
  }

  async findByCourse(courseId: string) {
    const course = await this.prismaService.course.findUnique({
      where: { id: courseId },
    });

    if (!course || course.deletedAt) {
      throw new NotFoundException('Course not found');
    }

    const videos = await this.prismaService.recordedVideo.findMany({
      where: { courseId },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    });

    return videos;
  }

  async update(id: string, dto: UpdateRecordedVideoDto) {
    await this.ensureExists(id);

    const updated = await this.prismaService.recordedVideo.update({
      where: { id },
      data: {
        moduleName: dto.moduleName,
        title: dto.title,
        videoUrl: dto.videoUrl,
        duration: dto.duration,
        order: dto.order,
        isFree: dto.isFree,
      },
    });

    this.logger.log(`Recorded video updated: ${updated.title}`);
    return updated;
  }

  async remove(id: string) {
    await this.ensureExists(id);

    await this.prismaService.recordedVideo.delete({ where: { id } });

    this.logger.log(`Recorded video deleted: ${id}`);
    return { message: 'Recorded video deleted successfully' };
  }

  private async ensureExists(id: string) {
    const video = await this.prismaService.recordedVideo.findUnique({
      where: { id },
    });

    if (!video) {
      throw new NotFoundException('Recorded video not found');
    }

    return video;
  }
}
