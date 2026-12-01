import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const provider = readFileSync(resolve(root, 'server/engine-core/src/fabric/providers/aws-native-client.ts'), 'utf8');
const lifecycle = readFileSync(resolve(root, 'server/engine-core/src/fabric/providers/aws-fargate-lifecycle.ts'), 'utf8');
const registry = readFileSync(resolve(root, 'server/engine-core/src/registry/action-registry-factory.ts'), 'utf8');
const certification = readFileSync(resolve(root, 'server/engine-core/physical-fargate-certification.ts'), 'utf8');

test('AWS Fargate provider delegates to real SDK/Docker lifecycle with zero simulation state', () => {
  assert.equal(provider.includes('fargateSimulationState'), false);
  assert.equal(provider.includes('FARGATE_PROVIDER_NOT_IMPLEMENTED'), false);
  assert.match(lifecycle, /GetAuthorizationTokenCommand/);
  assert.match(lifecycle, /DescribeImagesCommand/);
  assert.match(lifecycle, /RegisterTaskDefinitionCommand/);
  assert.match(lifecycle, /DeregisterTaskDefinitionCommand/);
  assert.match(lifecycle, /CreateServiceCommand/);
  assert.match(lifecycle, /UpdateServiceCommand/);
  assert.match(lifecycle, /DeleteServiceCommand/);
  assert.match(lifecycle, /DeleteClusterCommand/);
});

test('ECS observation fails closed when AWS reports failures or missing services', () => {
  assert.match(provider, /error\.ecs\.describe_services_failure|ECS_DESCRIBE_SERVICES_FAILURE/);
  assert.match(provider, /ECS_DESCRIBE_SERVICES_MISSING_RESOURCE/);
  assert.equal(provider.includes('describe_services_aws_call_failed_fallback'), false);
});

test('production action registry contains no synthetic Fargate success values', () => {
  assert.equal(registry.includes('0123456789abcdef0123456789abcdef'), false);
  assert.equal(registry.includes("'fargate-svc'"), false);
  assert.equal(registry.includes('arn:aws:ecs:eu-west-3:971671216490:task-definition'), false);
  assert.equal(registry.includes('arn:aws:ecs:eu-west-3:971671216490:service'), false);
  assert.match(registry, /AWS_PROVIDER_OPERATION_UNAVAILABLE: pushContainerImage/);
  assert.match(registry, /AWS_PROVIDER_OPERATION_UNAVAILABLE: createTaskDefinition/);
});

test('physical Fargate certification does not monkeypatch or suppress AWS observation failures', () => {
  assert.equal(certification.includes('origCreateTaskDef'), false);
  assert.equal(certification.includes('fargateSimulationState'), false);
  assert.equal(certification.includes('describeServices(globalClusterName, [globalServiceArn]).catch'), false);
});
