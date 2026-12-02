/**
 * Strict AWS resource-lookup error classification for cleanup verification.
 *
 * Only explicit not-found error codes and HTTP 404 are absence evidence.
 * Authorization, malformed-request, throttling, transport and all unknown
 * errors must remain scan failures.
 */
export function isResourceNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const value = error as {
    name?: unknown;
    Code?: unknown;
    code?: unknown;
    statusCode?: unknown;
    $metadata?: { httpStatusCode?: unknown };
  };

  const codes = [value.name, value.Code, value.code]
    .filter((entry): entry is string => typeof entry === 'string')
    .map((entry) => entry.trim());

  if (codes.some((code) =>
    code === 'NotFound' ||
    code === 'NoSuchBucket' ||
    /(?:\.NotFound|NotFound(?:Exception|Fault)?)$/i.test(code)
  )) {
    return true;
  }

  const status = value.$metadata?.httpStatusCode ?? value.statusCode;
  return status === 404 || status === '404';
}

/**
 * ECS DescribeServices reports several resource/authorization failures in a
 * successful HTTP response. Only reason=MISSING proves the service is absent.
 */
export function assertEcsDescribeServicesResponse(response: unknown): void {
  if (!response || typeof response !== 'object') {
    throw new Error('ECS_DESCRIBE_SERVICES_INVALID_RESPONSE');
  }

  const value = response as { services?: unknown; failures?: unknown };
  if (value.services !== undefined && !Array.isArray(value.services)) {
    throw new Error('ECS_DESCRIBE_SERVICES_INVALID_SERVICES_FIELD');
  }
  if (value.failures !== undefined && !Array.isArray(value.failures)) {
    throw new Error('ECS_DESCRIBE_SERVICES_INVALID_FAILURES_FIELD');
  }

  const services = Array.isArray(value.services) ? value.services : [];
  const failures = Array.isArray(value.failures) ? value.failures : [];
  const unexpectedFailures = failures.filter((failure: any) =>
    String(failure?.reason || '').toUpperCase() !== 'MISSING'
  );

  if (unexpectedFailures.length > 0) {
    throw new Error(`ECS_DESCRIBE_SERVICES_UNRESOLVED_FAILURES: ${JSON.stringify(unexpectedFailures)}`);
  }

  if (services.length === 0 && failures.length === 0) {
    throw new Error('ECS_DESCRIBE_SERVICES_EMPTY_INDETERMINATE_RESPONSE');
  }
}
