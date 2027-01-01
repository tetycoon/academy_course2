import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomBytes } from 'crypto';

@Injectable()
export class R2StorageService {
  private readonly client?: S3Client;
  private readonly bucket: string;

  constructor(config: ConfigService) {
    this.bucket = config.get<string>('R2_BUCKET_NAME') ?? '';
    const endpoint = config.get<string>('R2_ENDPOINT');
    const accessKeyId = config.get<string>('R2_ACCESS_KEY_ID');
    const secretAccessKey = config.get<string>('R2_SECRET_ACCESS_KEY');
    const enabled = config.get<string>('R2_ENABLED') === 'true';
    if (!this.bucket || !endpoint || !accessKeyId || !secretAccessKey) {
      if (enabled) {
        throw new Error('R2 storage is enabled but required configuration is missing');
      }
      return;
    }
    this.client = new S3Client({ region: 'auto', endpoint, credentials: { accessKeyId, secretAccessKey } });
  }

  private ready(): S3Client {
    if (!this.client || !this.bucket) throw new ServiceUnavailableException('Private media storage is unavailable');
    return this.client;
  }

  createVideoKey(courseId: string, extension: string) {
    const safeExtension = /^\.(mp4|webm|mov)$/i.test(extension) ? extension.toLowerCase() : '.mp4';
    return `courses/${courseId}/videos/${randomBytes(24).toString('hex')}${safeExtension}`;
  }

  createMaterialKey(courseId: string, extension: string) {
    const safeExtension = /^\.(pdf|doc|docx|txt)$/i.test(extension)
      ? extension.toLowerCase()
      : '.pdf';
    return `courses/${courseId}/materials/${randomBytes(24).toString('hex')}${safeExtension}`;
  }

  async signedUpload(key: string, contentType: string, contentLength: number) {
    const client = this.ready();
    return getSignedUrl(client, new PutObjectCommand({ Bucket: this.bucket, Key: key, ContentType: contentType, ContentLength: contentLength }), { expiresIn: 300 });
  }
  async signedDownload(key: string, expiresIn = 3600) {
    const client = this.ready();
    return getSignedUrl(client, new GetObjectCommand({ Bucket: this.bucket, Key: key }), { expiresIn });
  }
  async head(key: string) {
    const client = this.ready();
    return client.send(new HeadObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  /** Reads only a small prefix for server-side file signature validation. */
  async readPrefix(key: string, length = 32): Promise<Buffer> {
    const client = this.ready();
    const response = await client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Range: `bytes=0-${Math.max(0, length - 1)}`,
      }),
    );
    if (!response.Body) {
      throw new ServiceUnavailableException('Private media storage is unavailable');
    }
    return Buffer.from(await response.Body.transformToByteArray());
  }
  async remove(key: string) {
    const client = this.ready();
    await client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
}
