import { Module } from '@nestjs/common';
import { MaterialsController } from './materials.controller';
import { MaterialsService } from './materials.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';

@Module({
  controllers: [MaterialsController],
  providers: [MaterialsService, EnrollmentAccessService],
  exports: [MaterialsService],
})
export class MaterialsModule {}
