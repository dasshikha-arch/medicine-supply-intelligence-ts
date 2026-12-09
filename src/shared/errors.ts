/**
 * Typed domain and HTTP error hierarchy ensuring safe error envelopes.
 * @module shared/errors
 */

import { HTTP_STATUS } from "./constants.js";

/** Base application error carrying a safe HTTP status code. */
export class AppError extends Error {
  public readonly statusCode: number;

  /** Create a typed application error. */
  public constructor(statusCode: number, message: string) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
  }
}

/** Raised when request input fails schema or business validation. */
export class ValidationError extends AppError {
  /** Create a 422 Unprocessable Entity validation error. */
  public constructor(message: string, statusCode: number = HTTP_STATUS.UNPROCESSABLE_ENTITY) {
    super(statusCode, message);
  }
}

/** Raised when a requested entity (proposal, facility, asset) does not exist. */
export class NotFoundError extends AppError {
  /** Create a 404 Not Found error. */
  public constructor(message: string) {
    super(HTTP_STATUS.NOT_FOUND, message);
  }
}

/** Raised when operator bearer authentication fails. */
export class AuthError extends AppError {
  /** Create a 401 Unauthorized error. */
  public constructor(message: string) {
    super(HTTP_STATUS.UNAUTHORIZED, message);
  }
}

/** Raised when an external AI/LLM provider fails, times out, or returns invalid JSON. */
export class ProviderError extends AppError {
  /** Create a typed provider failure error with mapped HTTP status code. */
  public constructor(statusCode: number, message: string) {
    super(statusCode, message);
  }
}
