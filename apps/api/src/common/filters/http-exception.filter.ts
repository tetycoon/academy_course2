import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse();

    // Never echo the query string: protected local-media links carry a
    // short-lived authorization token there, and an error body is the one place
    // it could otherwise escape into client logs or bug reports.
    const path = request.path ?? String(request.url ?? '').split('?')[0];

    // A lockout tells the client how long is left so the sign-in screen can show
    // a truthful countdown that survives a refresh. Only this one field is
    // forwarded — the rest of the exception payload is normalised below, so a
    // handler cannot accidentally leak internals into the response body.
    const retryAfterSeconds =
      typeof exceptionResponse === 'object' && exceptionResponse !== null
        ? (exceptionResponse as Record<string, unknown>).retryAfterSeconds
        : undefined;

    if (typeof retryAfterSeconds === 'number' && Number.isFinite(retryAfterSeconds)) {
      response.setHeader('Retry-After', Math.ceil(retryAfterSeconds));
    }

    const errorResponse = {
      success: false,
      statusCode: status,
      timestamp: new Date().toISOString(),
      path,
      method: request.method,
      message:
        typeof exceptionResponse === 'string'
          ? exceptionResponse
          : (exceptionResponse as Record<string, unknown>).message ||
            exception.message,
      error:
        typeof exceptionResponse === 'string'
          ? exception.name
          : (exceptionResponse as Record<string, unknown>).error ||
            exception.name,
      ...(typeof retryAfterSeconds === 'number' && Number.isFinite(retryAfterSeconds)
        ? { retryAfterSeconds: Math.ceil(retryAfterSeconds) }
        : {}),
    };

    if (status === HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${request.method} ${path}`,
        exception.stack,
      );
    }

    response.status(status).json(errorResponse);
  }
}
