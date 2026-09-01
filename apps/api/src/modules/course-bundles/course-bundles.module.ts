import { Module } from '@nestjs/common';
import { CourseBundlesController } from './course-bundles.controller';
import { CourseBundlesService } from './course-bundles.service';

@Module({
  controllers: [CourseBundlesController],
  providers: [CourseBundlesService],
  exports: [CourseBundlesService],
})
export class CourseBundlesModule {}