import type { ApiErrorBody } from '@cms/shared';
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { isConnectionError } from '../database/pg-errors.js';
import { AppError } from './app-error.js';

/** Turns every failure into the shared error format. Unknown errors never reveal details. */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request & { id?: string }>();
    const response = http.getResponse<Response>();
    const error = toAppError(exception);
    const requestId = String(request.id ?? '');

    if (error.status >= 500) {
      // Database errors can contain row values, so only the code and stack are logged.
      const cause = exception as { code?: string; name?: string; stack?: string };
      this.logger.error(
        { requestId, code: error.code, cause: cause?.code ?? cause?.name },
        stackWithoutMessage(cause?.stack),
      );
    }
    if (response.headersSent) return;

    const body: ApiErrorBody = {
      code: error.code,
      message: error.message,
      requestId,
      ...(error.fields ? { fields: error.fields } : {}),
    };
    response.status(error.status).json(body);
  }
}

function stackWithoutMessage(stack?: string): string {
  return (stack ?? '')
    .split('\n')
    .filter((line) => line.trimStart().startsWith('at '))
    .join('\n');
}

function toAppError(exception: unknown): AppError {
  if (exception instanceof AppError) return exception;
  if (isConnectionError(exception)) return new AppError('DATABASE_UNAVAILABLE');
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    if (status === 401) return new AppError('UNAUTHENTICATED');
    if (status === 403) return new AppError('FORBIDDEN');
    if (status === 404) return new AppError('NOT_FOUND');
    if (status === 429) return new AppError('RATE_LIMITED');
    if (status < 500) return new AppError('VALIDATION_FAILED');
  }
  // Errors from the body parser (bad JSON, body too large) carry a 4xx status.
  const status = (exception as { status?: unknown } | null)?.status;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    return new AppError('VALIDATION_FAILED');
  }
  return new AppError('INTERNAL_ERROR');
}
