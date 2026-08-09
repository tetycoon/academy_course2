import { BadRequestException } from '@nestjs/common';
import { UploadsController } from './uploads.controller';

const mockFile = (overrides: Partial<Express.Multer.File> = {}): Express.Multer.File =>
  ({
    fieldname: 'file',
    originalname: 'photo.png',
    encoding: '7bit',
    mimetype: 'image/png',
    size: 1024,
    filename: '1725000000000-123456789.png',
    ...overrides,
  }) as Express.Multer.File;

describe('UploadsController', () => {
  let controller: UploadsController;

  beforeEach(() => {
    controller = new UploadsController();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('uploadImage', () => {
    it('should return an image url with file metadata', () => {
      const result = controller.uploadImage(mockFile());

      expect(result).toEqual({
        url: '/uploads/images/1725000000000-123456789.png',
        originalName: 'photo.png',
        size: 1024,
        mimetype: 'image/png',
      });
    });

    it('should throw BadRequestException when no file is uploaded', () => {
      expect(() => controller.uploadImage(undefined as unknown as Express.Multer.File))
        .toThrow(BadRequestException);
    });
  });

  describe('uploadFile', () => {
    it('should return a file url with file metadata', () => {
      const result = controller.uploadFile(mockFile({ originalname: 'notes.pdf', mimetype: 'application/pdf' }));

      expect(result).toEqual({
        url: '/uploads/files/1725000000000-123456789.png',
        originalName: 'notes.pdf',
        size: 1024,
        mimetype: 'application/pdf',
      });
    });

    it('should throw BadRequestException when no file is uploaded', () => {
      expect(() => controller.uploadFile(undefined as unknown as Express.Multer.File))
        .toThrow(BadRequestException);
    });
  });
});
