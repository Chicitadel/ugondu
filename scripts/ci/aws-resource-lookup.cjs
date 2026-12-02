'use strict';

/**
 * Strict AWS resource-lookup error classification for cleanup verification.
 * Only explicit not-found codes and HTTP 404 prove absence. Authorization,
 * malformed-request, throttling, transport and unknown errors fail closed.
 */
function isResourceNotFoundError(error) {
  if (!error || typeof error !== 'object') return false;
  const codes = [error.name, error.Code, error.code]
    .filter((entry) => typeof entry === 'string')
    .map((entry) => entry.trim());

  if (codes.some((code) =>
    code === 'NotFound' ||
    code === 'NoSuchBucket' ||
    /(?:\.NotFound|NotFound(?:Exception|Fault)?)$/i.test(code)
  )) return true;

  const status = error.$metadata?.httpStatusCode ?? error.statusCode;
  return status === 404 || status === '404';
}

/**
 * ECS DescribeServices can report resource/authorization failures in a
 * successful HTTP response. Only reason=MISSING proves service absence.
 */
function assertEcsDescribeServicesResponse(response) {
  if (!response || typeof response !== 'object') {
    throw new Error('ECS_DESCRIBE_SERVICES_INVALID_RESPONSE');
  }
  if (response.services !== undefined && !Array.isArray(response.services)) {
    throw new Error('ECS_DESCRIBE_SERVICES_INVALID_SERVICES_FIELD');
  }
  if (response.failures !== undefined && !Array.isArray(response.failures)) {
    throw new Error('ECS_DESCRIBE_SERVICES_INVALID_FAILURES_FIELD');
  }

  const services = Array.isArray(response.services) ? response.services : [];
  const failures = Array.isArray(response.failures) ? response.failures : [];
  const unexpectedFailures = failures.filter((failure) =>
    String(failure?.reason || '').toUpperCase() !== 'MISSING'
  );

  if (unexpectedFailures.length > 0) {
    throw new Error(`ECS_DESCRIBE_SERVICES_UNRESOLVED_FAILURES: ${JSON.stringify(unexpectedFailures)}`);
  }
  if (services.length === 0 && failures.length === 0) {
    throw new Error('ECS_DESCRIBE_SERVICES_EMPTY_INDETERMINATE_RESPONSE');
  }
}

module.exports = { isResourceNotFoundError, assertEcsDescribeServicesResponse };
