import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { mkdirSync } from 'fs';
import { open, unlink } from 'fs/promises';
import { randomBytes } from 'crypto';
import { ApiTags, ApiOperation, ApiConsumes, ApiBody, ApiResponse } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '@prisma/client';
import { getUploadsDir } from './uploads.utils';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_FILE_SIZE = 20 * 1024 * 1024;
const MAX_VIDEO_SIZE = 500 * 1024 * 1024;

const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const FILE_MIMES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/zip',
  'application/x-zip-compressed',
  'text/plain',
];
const VIDEO_MIMES = ['video/mp4', 'video/webm', 'video/quicktime'];

function makeStorage(directory: string, maxSize: number, allowedMimes: string[]) {
  return {
    storage: diskStorage({
      destination: (req, file, cb) => {
        const dir = getUploadsDir(directory);
        mkdirSync(dir, { recursive: true });
        cb(null, dir);
      },
      filename: (req, file, cb) => {
        const uniqueSuffix = randomBytes(16).toString('hex');
        cb(null, `${uniqueSuffix}${extname(file.originalname).toLowerCase()}`);
      },
    }),
    limits: { fileSize: maxSize },
    fileFilter: (req: unknown, file: Express.Multer.File, cb: (error: Error | null, acceptFile: boolean) => void) => {
      if (!allowedMimes.includes(file.mimetype)) {
        cb(
          new BadRequestException(
            `File type ${file.mimetype} is not allowed`,
          ),
          false,
        );
        return;
      }
      cb(null, true);
    },
  };
}

@ApiTags('Uploads')
@Roles(Role.ADMIN)
@Controller('uploads')
export class UploadsController {
  @Post('image')
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileInterceptor(
      'file',
      makeStorage('images', MAX_IMAGE_SIZE, IMAGE_MIMES),
    ),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({ summary: '[Admin] Upload an image (jpg/png/webp/gif)' })
  @ApiResponse({ status: 201, description: 'Image uploaded' })
  async uploadImage(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    await this.assertFileSignature(file, 'image');
    return { url: `/uploads/images/${file.filename}`, ...this.describeFile(file) };
  }

  @Post('file')
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileInterceptor('file', makeStorage('files', MAX_FILE_SIZE, FILE_MIMES)),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({ summary: '[Admin] Upload a file (pdf/doc/zip/txt)' })
  @ApiResponse({ status: 201, description: 'File uploaded' })
  async uploadFile(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    await this.assertFileSignature(file, 'file');
    return { url: `/uploads/files/${file.filename}`, ...this.describeFile(file) };
  }

  @Post('video')
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileInterceptor('file', makeStorage('videos', MAX_VIDEO_SIZE, VIDEO_MIMES)),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  @ApiOperation({ summary: '[Admin] Upload a recorded video (mp4/webm/mov)' })
  @ApiResponse({ status: 201, description: 'Video uploaded' })
  async uploadVideo(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No video file uploaded');
    }

    await this.assertFileSignature(file, 'video');
    return { url: `/uploads/videos/${file.filename}`, ...this.describeFile(file) };
  }

  private describeFile(file: Express.Multer.File) {
    return {
      originalName: file.originalname,
      size: file.size,
      mimetype: file.mimetype,
    };
  }

  private async assertFileSignature(file: Express.Multer.File, category: 'image' | 'file' | 'video') {
    const handle = await open(file.path, 'r');
    const header = Buffer.alloc(32);
    try {
      await handle.read(header, 0, header.length, 0);
    } finally {
      await handle.close();
    }
    const startsWith = (...signature: number[]) => signature.every((value, index) => header[index] === value);
    const hasIsoMediaBrand = header.subarray(4, 8).toString('ascii') === 'ftyp';
    const isValid =
      (category === 'image' && (
        startsWith(0xff, 0xd8, 0xff) ||
        startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a) ||
        (startsWith(0x52, 0x49, 0x46, 0x46) && header.subarray(8, 12).toString('ascii') === 'WEBP') ||
        startsWith(0x47, 0x49, 0x46, 0x38)
      )) ||
      (category === 'file' && (
        startsWith(0x25, 0x50, 0x44, 0x46, 0x2d) ||
        startsWith(0x50, 0x4b, 0x03, 0x04) ||
        (file.mimetype === 'text/plain' && !header.includes(0))
      )) ||
      (category === 'video' && (hasIsoMediaBrand || startsWith(0x1a, 0x45, 0xdf, 0xa3)));

    if (!isValid) {
      await unlink(file.path).catch(() => undefined);
      throw new BadRequestException('The uploaded file content does not match the allowed file type');
    }
  }
}
