/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Server / Shared / Public Error Disclosure Boundary (AR-STD-EXC-001)
 * File           : public-error-boundary.ts
 * Version        : 1.0.0
 * Author         : Ignatus Chika Ujomor & Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2027-01-02
 * Last Modified  : 2027-01-02
 * Classification : ENTERPRISE | SECURITY
 *
 * Governance:
 * - Corporate Policy Governed (AR-STD-EXC-001 v1.0.0)
 * - Security Reviewed
 * - Architecture Controlled
 * - Fail-Closed Diagnostic Redaction
 *
 * Standards:
 * - ISO 27001 / SOC 2 Type II / OWASP ASVS / NIST SP 800-53
 *
 * Copyright (c) 2027 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import { randomBytes, randomUUID } from 'crypto';
import { Logger } from './logger';
import { __t } from './i18n';

const CORRELATION_ID_RE = /^[A-Za-z0-9._:-]{1,64}$/;
export const PUBLIC_ERROR_REFERENCE_RE = /^ERR-[0-9a-f]{32}$/;

const FORBIDDEN_DISCLOSURE_PATTERNS: ReadonlyArray<RegExp> = [
  /\bat\s+[^\n]+\([^)]+:\d+:\d+\)/,
  /\n\s*at\s+/,
  /(?:[A-Za-z]:\\|\/(?:usr|var|etc|home|opt|tmp|app|srv|root|proc|mnt)\/)[^\s'"]+/,
  /\.(?:ts|tsx|js|mjs|cjs|php|py|go|sql|pem|key|crt|env|sqlite|db)\b/i,
  /\b(?:SELECT\s+[\s\S]+?\s+FROM|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM|DROP\s+TABLE|ALTER\s+TABLE)\b/i,
  /\b(?:postgres|postgresql|mysql|mariadb|mongodb|redis|amqp|ssh):\/\/[^\s'"]+/i,
  /\b(?:ECONNREFUSED|ECONNRESET|ENOTFOUND|ETIMEDOUT|EACCES|EPERM|ENOENT|SQLITE_[A-Z_]+)\b/,
  /\b(?:127\.\d{1,3}\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3})\b/,
  /\b(?:[a-z0-9-]+\.internal|localhost:\d{2,5})\b/i,
  /-----BEGIN [A-Z0-9 ]+-----/,
  /\b(?:password|passwd|secret|private_key|api_key|access_key|client_secret|session_secret|authorization|bearer)\s*[=:]\s*\S+/i,
  /\b(?:sk-[A-Za-z0-9_-]{10,}|ab_(?:prod|live|test)_[A-Za-z0-9_-]{6,}|pcred_[A-Za-z0-9_-]{6,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{20,})\b/,
];

/**
 * Generates a server-controlled, opaque 128-bit CSPRNG public error reference
 * independent of inbound headers or client-supplied correlation identifiers
 * (AR-STD-EXC-001 v1.0.0 Section 4 Requirement 2 & UG-SEC-NEW-002).
 */
export function generatePublicErrorReference(): string {
  return `ERR-${randomBytes(16).toString('hex')}`;
}

/**
 * Validates an internal trace/correlation identifier strictly for restricted
 * server-side diagnostic logging and inter-service telemetry — never for
 * public error response reflection.
 */
export function resolveSafeCorrelationId(rawHeader: unknown): string {
  if (typeof rawHeader === 'string') {
    const trimmed = rawHeader.trim();
    if (CORRELATION_ID_RE.test(trimmed)) {
      return trimmed;
    }
  }
  return randomUUID();
}

export function containsForbiddenDiagnosticDisclosure(value: string): boolean {
  if (!value) return false;
  return FORBIDDEN_DISCLOSURE_PATTERNS.some((re) => re.test(value));
}

/**
 * Normalizes a domain validation message for client responses under AR-STD-EXC-001.
 * Any string containing stack frames, filesystem paths, SQL/connection URIs,
 * internal hostnames/IPs, OS errno codes, or credentials is replaced with fallbackMessage.
 */
export function sanitizePublicErrorMessage(
  rawMessage: unknown,
  fallbackMessage: string = 'Request could not be completed.'
): string {
  if (typeof rawMessage !== 'string') {
    return fallbackMessage;
  }
  const trimmed = rawMessage.trim();
  if (!trimmed || trimmed.length > 280 || containsForbiddenDiagnosticDisclosure(trimmed)) {
    return fallbackMessage;
  }
  return trimmed;
}

export interface SafePublicErrorResponse {
  status: number;
  body: {
    error: string;
    message: string;
    reference: string;
  };
}

function ensureServerErrorReference(candidate?: string): string {
  return typeof candidate === 'string' && PUBLIC_ERROR_REFERENCE_RE.test(candidate)
    ? candidate
    : generatePublicErrorReference();
}

function applyPublicErrorHeaders(res: any, reference: string): void {
  if (typeof res?.removeHeader === 'function') {
    res.removeHeader('x-correlation-id');
    res.removeHeader('X-Correlation-ID');
    res.removeHeader('x-request-id');
    res.removeHeader('X-Request-ID');
  }
  if (typeof res?.setHeader === 'function') {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Error-Reference', reference);
  }
}

export function classifyPublicHttpError(
  err: unknown,
  serverReference?: string
): SafePublicErrorResponse {
  const reference = ensureServerErrorReference(serverReference);
  const rawMsg = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const anyErr = (err && typeof err === 'object' ? err : {}) as Record<string, unknown>;
  const statusHint =
    typeof anyErr.status === 'number'
      ? anyErr.status
      : typeof anyErr.statusCode === 'number'
        ? anyErr.statusCode
        : 0;
  const errType = typeof anyErr.type === 'string' ? anyErr.type : '';

  if (rawMsg.includes('cors_policy_violation') || /\bCORS\b/.test(rawMsg)) {
    return {
      status: 403,
      body: {
        error: 'CORS_POLICY_VIOLATION',
        message: 'Cross-origin request rejected by policy.',
        reference,
      },
    };
  }

  if (errType === 'entity.too.large' || statusHint === 413) {
    return {
      status: 413,
      body: {
        error: 'PAYLOAD_TOO_LARGE',
        message: 'Request payload exceeds maximum permitted size.',
        reference,
      },
    };
  }

  if (
    errType === 'entity.parse.failed' ||
    (err instanceof SyntaxError && statusHint === 400 && 'body' in anyErr)
  ) {
    return {
      status: 400,
      body: {
        error: 'INVALID_REQUEST_BODY',
        message: 'Malformed request payload.',
        reference,
      },
    };
  }

  return {
    status: 500,
    body: {
      error: 'INTERNAL_ERROR',
      message: 'An unexpected internal error occurred.',
      reference,
    },
  };
}

export function createPublicNotFoundHandler() {
  return (_req: any, res: any): void => {
    const reference = generatePublicErrorReference();
    applyPublicErrorHeaders(res, reference);
    res.status(404).json({
      error: 'NOT_FOUND',
      message: 'Requested endpoint does not exist.',
      reference,
    });
  };
}

/**
 * Express 4-argument error middleware compliant with AR-STD-EXC-001 v1.0.0.
 * Logs diagnostics and validated internal correlation context solely to restricted
 * server logs, while returning a strictly server-generated opaque ERR-<hex> reference.
 */
export function createPublicExpressErrorHandler(serviceName: string) {
  return (err: any, req: any, res: any, _next: any): void => {
    const reference = generatePublicErrorReference();
    const internalCorrelationId = resolveSafeCorrelationId(
      req?.correlationId ?? req?.headers?.['x-correlation-id']
    );
    const classified = classifyPublicHttpError(err, reference);

    Logger.error(__t('ui.responses.unknown_error'), {
      service: serviceName,
      reference,
      correlationId: internalCorrelationId,
      statusCode: classified.status,
      errorCode: classified.body.error,
      method: typeof req?.method === 'string' ? req.method : undefined,
      path: typeof req?.path === 'string' ? req.path : undefined,
      exceptionName: err instanceof Error ? err.name : typeof err,
      diagnostic: Logger.redact(
        err instanceof Error ? { message: err.message } : { value: String(err) }
      ),
    });

    if (res?.headersSent) {
      return;
    }

    applyPublicErrorHeaders(res, reference);
    res.status(classified.status).json(classified.body);
  };
}
