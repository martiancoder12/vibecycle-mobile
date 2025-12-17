/**
 * Error handling middleware for API endpoints
 * Requirements: 8.5 - proper error handling for concurrent operations
 */

export interface ApiError {
  message: string;
  code: string;
  statusCode: number;
  details?: unknown;
}

export class ValidationError extends Error {
  constructor(
    message: string,
    public readonly field?: string,
    public readonly value?: unknown
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class NotFoundError extends Error {
  constructor(resource: string, id?: string) {
    super(`${resource}${id ? ` with id ${id}` : ''} not found`);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export class UnauthorizedError extends Error {
  constructor(message = 'Unauthorized') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

/**
 * Convert errors to standardized API error format
 */
export function createApiError(error: Error): ApiError {
  if (error instanceof ValidationError) {
    return {
      message: error.message,
      code: 'VALIDATION_ERROR',
      statusCode: 400,
      details: { field: error.field, value: error.value }
    };
  }

  if (error instanceof NotFoundError) {
    return {
      message: error.message,
      code: 'NOT_FOUND',
      statusCode: 404
    };
  }

  if (error instanceof ConflictError) {
    return {
      message: error.message,
      code: 'CONFLICT',
      statusCode: 409
    };
  }

  if (error instanceof UnauthorizedError) {
    return {
      message: error.message,
      code: 'UNAUTHORIZED',
      statusCode: 401
    };
  }

  // Default server error
  return {
    message: 'Internal server error',
    code: 'INTERNAL_ERROR',
    statusCode: 500,
    details: process.env.NODE_ENV === 'development' ? error.message : undefined
  };
}

/**
 * Express error handling middleware
 */
import { Request, Response, NextFunction } from 'express';

export function errorHandler(error: Error, req: Request, res: Response, next: NextFunction): void {
  const apiError = createApiError(error);
  
  // Log error for debugging
  console.error(`API Error: ${apiError.code} - ${apiError.message}`, {
    url: req.url,
    method: req.method,
    error: error.stack
  });

  res.status(apiError.statusCode).json({
    success: false,
    error: apiError.code,
    message: apiError.message,
    details: apiError.details
  });
}