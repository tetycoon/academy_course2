import { Module } from '@nestjs/common';
import { CustomersController } from './customers.controller';
import { CountriesController } from './countries.controller';
import { CustomersService } from './customers.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { AuditLogModule } from '../audit-log/audit-log.module';

@Module({
  imports: [NotificationsModule, AuditLogModule],
  // CountriesController first: Nest matches routes in registration order, and
  // CustomersController's `@Get(':id')` would otherwise swallow
  // `GET /customers/countries` and demand an admin token for it.
  controllers: [CountriesController, CustomersController],
  providers: [CustomersService],
  exports: [CustomersService],
})
export class CustomersModule {}
