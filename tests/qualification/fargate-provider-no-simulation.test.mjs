import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const provider = readFileSync(resolve(root, 'server/engine-core/src/fabric/providers/aws-native-client.ts'), 'utf8');
const registry = readFileSync(resolve(root, 'server/engine-core/src/registry/action-registry-factory.ts'), 'utf8');
const certification = readFileSync(resolve(root, 'server/engine-core/physical-fargate-certification.ts'), 'utf8');

test('AWS Fargate provider cannot synthesize cloud state or resource identities', () => {
  assert.equal(provider.includes('fargateSimulationState'), false);
  assert.match(provider, /FARGATE_PROVIDER_NOT_IMPLEMENTED: real Docker image build is required/);
  assert.match(provider, /FARGATE_PROVIDER_NOT_IMPLEMENTED: real ECR image push/);
  assert.match(provider, /FARGATE_PROVIDER_NOT_IMPLEMENTED: real ECS task-definition registration/);
  assert.match(provider, /FARGATE_PROVIDER_NOT_IMPLEMENTED: real ECS service creation/);
  assert.match(provider, /FARGATE_PROVIDER_NOT_IMPLEMENTED: real ECS rollback/);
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
