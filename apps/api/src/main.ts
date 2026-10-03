import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { join } from 'path';
import express from 'express';
import { AppModule } from './app.module';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { PrismaClientExceptionFilter } from './common/filters/prisma-client-exception.filter';
import { isTrustProxyEnabled } from './common/services/request-client-info.service';
import { getUploadsDir } from './modules/uploads/uploads.utils';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    rawBody: true,
  });

  app.setGlobalPrefix('api');

  // Production API traffic must arrive through the single Nginx hop. Parsed via
  // the same helper RequestClientInfoService uses, so Express's forwarded-header
  // handling and the API's own IP extraction can never disagree — a mismatch is
  // exactly what lets a client spoof its way into someone else's rate-limit
  // bucket. Left off, every caller is attributed to the proxy address.
  if (isTrustProxyEnabled(process.env.TRUST_PROXY)) {
    app.set('trust proxy', 1);
  } else if (process.env.NODE_ENV === 'production') {
    logger.warn(
      'TRUST_PROXY is not set. If this API runs behind Nginx, all requests will be attributed ' +
        'to the proxy address and rate limiting will apply globally instead of per client.',
    );
  }

  // Course banners and trainer imagery are public. Materials and recorded
  // videos are served through authorization-aware endpoints instead.
  app.useStaticAssets(getUploadsDir('images'), { prefix: '/uploads/images' });

  app.use(helmet());

  app.use(
    compression({
      level: 6,
      threshold: 0,
      filter: (req, res) => {
        if (req.headers['x-no-compression']) {
          return false;
        }
        return compression.filter(req, res);
      },
    }),
  );

  app.use(cookieParser());

  const corsOrigins = (process.env.CORS_ORIGIN || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000'))
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (process.env.NODE_ENV === 'production' && corsOrigins.length === 0) {
    throw new Error('CORS_ORIGIN must be configured in production');
  }

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  app.useGlobalFilters(
    new HttpExceptionFilter(),
    new PrismaClientExceptionFilter(),
  );

  app.useGlobalInterceptors(
    new LoggingInterceptor(),
    new TransformInterceptor(),
  );

  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Antony Online Course API')
      .setDescription('API for the Antony Online Course Software')
      .setVersion('1.0')
      .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT', name: 'JWT', in: 'header' }, 'JWT-auth')
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  const server = app.getHttpAdapter().getInstance() as express.Express;
  server.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  const port = process.env.API_PORT || process.env.PORT || 4000;
  await app.listen(port);

  logger.log(`Application is running on: http://localhost:${port}`);
  if (process.env.NODE_ENV !== 'production') logger.log(`Swagger UI: http://localhost:${port}/api/docs`);
}

bootstrap();
