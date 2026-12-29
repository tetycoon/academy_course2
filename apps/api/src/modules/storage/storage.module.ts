import { Module } from '@nestjs/common';
import { R2StorageService } from './r2-storage.service';
import { CloudflareStreamService } from './cloudflare-stream.service';

@Module({
  providers: [R2StorageService, CloudflareStreamService],
  exports: [R2StorageService, CloudflareStreamService],
})
export class StorageModule {}
