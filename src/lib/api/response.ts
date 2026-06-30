import { NextResponse } from "next/server";
import { AppError, isAppError, toAppError } from "@/lib/errors";
import { logger } from "@/lib/logging/logger";

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export function apiSuccess<T>(data: T, status = 200): NextResponse<ApiSuccessResponse<T>> {
  return NextResponse.json({ success: true, data }, { status });
}

export function apiError(error: AppError): NextResponse<ApiErrorResponse> {
  return NextResponse.json(
    {
      success: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
    },
    { status: error.statusCode }
  );
}

export function handleApiError(error: unknown, context: string): NextResponse<ApiErrorResponse> {
  const appError = toAppError(error);

  if (!isAppError(error) || !error.isOperational) {
    logger.error(`Unhandled error in ${context}`, { error });
  } else {
    logger.warn(`Operational error in ${context}`, {
      code: appError.code,
      message: appError.message,
    });
  }

  return apiError(appError);
}
