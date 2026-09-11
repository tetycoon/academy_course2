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

    const payload =
      typeof exceptionResponse === 'object' && exceptionResponse !== null
        ? (exceptionResponse as Record<string, unknown>)
        : {};

    /*
     * Machine-readable fields the client is allowed to act on, forwarded
     * verbatim. Everything else in an exception payload is normalised away, so
     * a handler cannot accidentally leak internals into a response body — but
     * these few carry meaning the UI cannot reconstruct from a message string:
     *
     *  - retryAfterSeconds: lets a sign-in screen show a truthful countdown
     *    that survives a refresh.
     *  - code + enrollmentId: tell the portal that a completed course is locked
     *    to another device, so it can offer "Request New Device Access" instead
     *    of a dead-end error. Matching on the message text instead would break
     *    the moment the wording changed.
     */
    const passthrough: Record<string, unknown> = {};
    for (const key of ['code', 'enrollmentId'] as const) {
      if (typeof payload[key] === 'string') {
        passthrough[key] = payload[key];
      }
    }

    const retryAfterSeconds = payload.retryAfterSeconds;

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
      ...passthrough,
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
