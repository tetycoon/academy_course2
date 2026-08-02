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
import { ApiTags, ApiOperation, ApiConsumes, ApiBody, ApiResponse } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '@prisma/client';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_FILE_SIZE = 20 * 1024 * 1024;

const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const FILE_MIMES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/zip',
  'application/x-zip-compressed',
  'text/plain',
];

function makeStorage(directory: string, maxSize: number, allowedMimes: string[]) {
  return {
    storage: diskStorage({
      destination: (req, file, cb) => {
        const dir = join(process.cwd(), 'uploads', directory);
        mkdirSync(dir, { recursive: true });
        cb(null, dir);
      },
      filename: (req, file, cb) => {
        const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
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
  uploadImage(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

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
  uploadFile(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    return { url: `/uploads/files/${file.filename}`, ...this.describeFile(file) };
  }

  private describeFile(file: Express.Multer.File) {
    return {
      originalName: file.originalname,
      size: file.size,
      mimetype: file.mimetype,
    };
  }
}
