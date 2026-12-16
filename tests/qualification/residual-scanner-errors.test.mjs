import { createRequire } from 'node:module';
import { test } from 'node:test';
import * as assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const {
  isResourceNotFoundError,
  assertEcsDescribeServicesResponse
} = require('../../scripts/ci/aws-resource-lookup.cjs');

test('RESIDUAL-ERR-001: explicit AWS resource-not-found codes are absence evidence', () => {
  for (const name of [
    'InvalidVpcID.NotFound',
    'InvalidSubnetID.NotFound',
    'InvalidGroup.NotFound',
    'InvalidInstanceID.NotFound',
    'InvalidSnapshot.NotFound',
    'DBInstanceNotFoundFault',
    'DBSubnetGroupNotFoundFault',
    'DBSnapshotNotFound',
    'RepositoryNotFoundException',
    'ClusterNotFoundException',
    'ServiceNotFoundException',
    'ResourceNotFoundException',
    'NoSuchBucket'
  ]) {
    assert.equal(isResourceNotFoundError({ name }), true, name);
  }
  assert.equal(isResourceNotFoundError({ $metadata: { httpStatusCode: 404 } }), true);
});

test('RESIDUAL-ERR-002: access denied and forbidden responses are never treated as missing', () => {
  assert.equal(isResourceNotFoundError({ name: 'AccessDeniedException', $metadata: { httpStatusCode: 403 } }), false);
  assert.equal(isResourceNotFoundError({ name: 'Forbidden', statusCode: 403 }), false);
  assert.equal(isResourceNotFoundError({ message: 'Forbidden', $metadata: { httpStatusCode: 403 } }), false);
});

test('RESIDUAL-ERR-003: invalid requests and generic errors fail closed', () => {
  assert.equal(isResourceNotFoundError({ name: 'InvalidParameterException', $metadata: { httpStatusCode: 400 } }), false);
  assert.equal(isResourceNotFoundError({ name: 'ClientException', message: 'Unable to describe resource' }), false);
  assert.equal(isResourceNotFoundError({ message: 'resource not found' }), false);
  assert.equal(isResourceNotFoundError(new Error('unknown provider failure')), false);
});

test('RESIDUAL-ERR-004: ECS MISSING failures are accepted as absence evidence', () => {
  assert.doesNotThrow(() => assertEcsDescribeServicesResponse({
    services: [],
    failures: [{ arn: 'arn:aws:ecs:eu-west-3:123456789012:service/c/s', reason: 'MISSING' }]
  }));
});

test('RESIDUAL-ERR-005: ECS access-denied and other failures make the scan incomplete', () => {
  assert.throws(() => assertEcsDescribeServicesResponse({
    services: [],
    failures: [{ arn: 'service', reason: 'ACCESS_DENIED', detail: 'not authorized' }]
  }), /ECS_DESCRIBE_SERVICES_UNRESOLVED_FAILURES/);
  assert.throws(() => assertEcsDescribeServicesResponse({
    services: [],
    failures: [{ arn: 'service', reason: 'INVALID_PARAMETER' }]
  }), /ECS_DESCRIBE_SERVICES_UNRESOLVED_FAILURES/);
});

test('RESIDUAL-ERR-006: an empty ECS response without services or failure evidence is indeterminate', () => {
  assert.throws(() => assertEcsDescribeServicesResponse({ services: [], failures: [] }), /EMPTY_INDETERMINATE_RESPONSE/);
  assert.throws(() => assertEcsDescribeServicesResponse({}), /EMPTY_INDETERMINATE_RESPONSE/);
});

test('RESIDUAL-ERR-007: active ECS services remain inspectable for residual detection', () => {
  assert.doesNotThrow(() => assertEcsDescribeServicesResponse({
    services: [{ status: 'ACTIVE', runningCount: 1 }],
    failures: []
  }));
});
