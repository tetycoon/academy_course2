import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaClientExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaClientExceptionFilter.name);

  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Database error occurred';

    switch (exception.code) {
      case 'P2000':
        status = HttpStatus.BAD_REQUEST;
        message = 'Value provided is too long for the field';
        break;
      case 'P2001':
        status = HttpStatus.NOT_FOUND;
        message = 'Record does not exist';
        break;
      case 'P2002':
        status = HttpStatus.CONFLICT;
        {
          const target = (exception.meta?.target as string[]) || [];
          message = `Unique constraint violation on: ${target.join(', ')}`;
        }
        break;
      case 'P2003':
        status = HttpStatus.BAD_REQUEST;
        message = 'Foreign key constraint violation';
        break;
      case 'P2004':
        status = HttpStatus.BAD_REQUEST;
        message = 'Constraint violation';
        break;
      case 'P2005':
        status = HttpStatus.BAD_REQUEST;
        message = 'Invalid value for the field';
        break;
      case 'P2025':
        status = HttpStatus.NOT_FOUND;
        message = 'Record not found';
        break;
      case 'P2023':
        status = HttpStatus.BAD_REQUEST;
        message = 'Inconsistent column data';
        break;
      default:
        this.logger.error(
          `Unhandled Prisma error: ${exception.code}`,
          exception.message,
        );
        message = 'An unexpected database error occurred';
        break;
    }

    const errorResponse = {
      success: false,
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
      message,
      error: 'Database Error',
    };

    response.status(status).json(errorResponse);
  }
}
