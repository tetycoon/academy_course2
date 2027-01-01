import { Module } from '@nestjs/common';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { RazorpayService } from './razorpay.service';
import { PricingService } from './pricing.service';
import { InvoiceOutboxService } from './invoice-outbox.service';
import { InvoiceWorkerService } from './invoice-worker.service';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [NotificationsModule],
  controllers: [PaymentsController],
  providers: [
    PaymentsService,
    RazorpayService,
    PricingService,
    InvoiceOutboxService,
    InvoiceWorkerService,
  ],
  exports: [
    PaymentsService,
    PricingService,
    InvoiceOutboxService,
    InvoiceWorkerService,
  ],
})
export class PaymentsModule {}
