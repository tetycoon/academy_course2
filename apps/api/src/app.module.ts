import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bull';
import { ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { PrismaModule } from './prisma/prisma.module';
import { CommonModule } from './common/common.module';
import { RedisThrottlerStorage } from './common/throttler/redis-throttler.storage';
import { ClientIpThrottlerGuard } from './common/throttler/client-ip-throttler.guard';
import { SecurityModule } from './modules/security/security.module';
import { AuthModule } from './modules/auth/auth.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { CoursesModule } from './modules/courses/courses.module';
import { CoursePlansModule } from './modules/course-plans/course-plans.module';
import { TrainersModule } from './modules/trainers/trainers.module';
import { RecordedVideosModule } from './modules/recorded-videos/recorded-videos.module';
import { CustomersModule } from './modules/customers/customers.module';
import { EnrollmentsModule } from './modules/enrollments/enrollments.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { BatchesModule } from './modules/batches/batches.module';
import { SessionsModule } from './modules/sessions/sessions.module';
import { MaterialsModule } from './modules/materials/materials.module';
import { CertificatesModule } from './modules/certificates/certificates.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { StorageModule } from './modules/storage/storage.module';
import { AuditLogModule } from './modules/audit-log/audit-log.module';
import { InvitationsModule } from './modules/invitations/invitations.module';
import { QuestionsModule } from './modules/questions/questions.module';
import { QuizzesModule } from './modules/quizzes/quizzes.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { AuditLogInterceptor } from './common/interceptors/audit-log.interceptor';

function buildRedisUrl(configService: ConfigService): string {
  const url = configService.get<string>('REDIS_URL');
  if (url) {
    return url;
  }

  const host = configService.get<string>('REDIS_HOST', 'localhost');
  const port = parseInt(configService.get<string>('REDIS_PORT', '6379'), 10);
  const password = configService.get<string>('REDIS_PASSWORD');

  return `redis://${password ? `:${encodeURIComponent(password)}@` : ''}${host}:${port}`;
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../../.env', '.env'],
    }),
    // Rate-limit counters live in Redis so they survive restarts and are shared
    // across replicas; the storage falls back to in-memory counters if Redis is
    // unreachable rather than failing requests.
    ThrottlerModule.forRootAsync({
      imports: [CommonModule],
      inject: [RedisThrottlerStorage],
      useFactory: (storage: RedisThrottlerStorage) => ({
        throttlers: [{ ttl: 60000, limit: 60 }],
        storage,
      }),
    }),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        url: buildRedisUrl(configService),
      }),
    }),
    CommonModule,
    PrismaModule,
    SecurityModule,
    AuthModule,
    CategoriesModule,
    CoursesModule,
    CoursePlansModule,
    TrainersModule,
    RecordedVideosModule,
    CustomersModule,
    EnrollmentsModule,
    PaymentsModule,
    BatchesModule,
    SessionsModule,
    MaterialsModule,
    CertificatesModule,
    NotificationsModule,
    AnalyticsModule,
    UploadsModule,
    StorageModule,
    AuditLogModule,
    InvitationsModule,
    QuestionsModule,
    QuizzesModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ClientIpThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditLogInterceptor,
    },
  ],
})
export class AppModule {}
