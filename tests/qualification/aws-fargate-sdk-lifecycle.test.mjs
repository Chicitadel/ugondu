import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const {
  buildRealContainerImage,
  pushRealContainerImage,
  registerRealTaskDefinition,
  deregisterRealTaskDefinition,
  createRealContainerService,
  deleteRealContainerService,
  deployRealFargate,
  rollbackRealFargateDeployment
} = require(path.join(root, 'server/engine-core/dist/fabric/providers/aws-fargate-lifecycle.js'));

function makeClients(calls) {
  let serviceDeleted = false;
  const mk = (ns) => ({
    config: { region: async () => 'eu-west-3' },
    send: async (cmd) => {
      const name = cmd.constructor.name;
      calls.push({ ns, name, input: cmd.input });
      if (name === 'GetAuthorizationTokenCommand') {
        return { authorizationData: [{ authorizationToken: Buffer.from('AWS:tok123').toString('base64'), proxyEndpoint: 'https://971671216490.dkr.ecr.eu-west-3.amazonaws.com' }] };
      }
      if (name === 'DescribeRepositoriesCommand') {
        return { repositories: [{ repositoryUri: '971671216490.dkr.ecr.eu-west-3.amazonaws.com/ugondu-cor-fargate-tx1' }] };
      }
      if (name === 'DescribeImagesCommand') {
        return { imageDetails: [{ imageDigest: 'sha256:' + 'a'.repeat(64) }] };
      }
      if (name === 'GetCallerIdentityCommand') return { Account: '971671216490' };
      if (name === 'RegisterTaskDefinitionCommand') {
        return { taskDefinition: { taskDefinitionArn: 'arn:aws:ecs:eu-west-3:971671216490:task-definition/ugondu-cor-fargate-tx1-task:1' } };
      }
      if (name === 'DescribeClustersCommand') return { clusters: [] };
      if (name === 'CreateClusterCommand') return { cluster: { clusterName: cmd.input.clusterName } };
      if (name === 'DescribeVpcsCommand') return { Vpcs: [{ VpcId: 'vpc-07509a515ac463e0b' }] };
      if (name === 'DescribeSubnetsCommand') return { Subnets: [{ SubnetId: 'subnet-1' }, { SubnetId: 'subnet-2' }] };
      if (name === 'DescribeSecurityGroupsCommand') return { SecurityGroups: [{ GroupId: 'sg-1' }] };
      if (name === 'CreateServiceCommand') {
        return { service: { serviceArn: `arn:aws:ecs:eu-west-3:971671216490:service/${cmd.input.cluster}/${cmd.input.serviceName}` } };
      }
      if (name === 'DeleteServiceCommand') {
        serviceDeleted = true;
        return {};
      }
      if (name === 'DescribeServicesCommand') {
        return { services: [{ status: serviceDeleted ? 'INACTIVE' : 'ACTIVE', taskDefinition: 'arn:aws:ecs:eu-west-3:971671216490:task-definition/ugondu-cor-fargate-tx1-task:1' }] };
      }
      return {};
    }
  });
  return {
    ec2: mk('ec2'),
    ecr: mk('ecr'),
    ecs: mk('ecs'),
    sts: mk('sts'),
    transactionId: 'tx1'
  };
}

test('FARGATE-SDK-001: buildRealContainerImage fails closed when Dockerfile is missing and returns inspected ID when present', async () => {
  await assert.rejects(() => buildRealContainerImage('nonexistent.Dockerfile', 'test:tag'), /DOCKERFILE_NOT_FOUND/);
  const dockerCalls = [];
  const res = await buildRealContainerImage(path.join(root, 'Dockerfile.fargate'), 'ugondu-cor-fargate-tx1:cert-build', (args) => {
    dockerCalls.push(args);
    return args[0] === 'image' ? 'sha256:localimg' : '';
  });
  assert.equal(res.id, 'sha256:localimg');
  assert.equal(dockerCalls[0][0], 'build');
  assert.equal(dockerCalls[1][0], 'image');
});

test('FARGATE-SDK-002: pushRealContainerImage authenticates ECR, pushes image, and verifies sha256 digest', async () => {
  const calls = [];
  const dockerCalls = [];
  const clients = makeClients(calls);
  clients.execDocker = (args, input) => { dockerCalls.push({ args, input }); return ''; };
  const res = await pushRealContainerImage(clients, 'sha256:localimg', 'ugondu-cor-fargate-tx1');
  assert.equal(res.digest, 'sha256:' + 'a'.repeat(64));
  assert.match(res.id, /971671216490\.dkr\.ecr\.eu-west-3\.amazonaws\.com\/ugondu-cor-fargate-tx1@sha256:/);
  assert.equal(dockerCalls[0].args[0], 'login');
  assert.equal(dockerCalls[0].input, 'tok123');
  assert.equal(dockerCalls[1].args[0], 'tag');
  assert.equal(dockerCalls[2].args[0], 'push');
  assert.ok(calls.some((c) => c.name === 'GetAuthorizationTokenCommand'));
  assert.ok(calls.some((c) => c.name === 'DescribeImagesCommand'));
});

test('FARGATE-SDK-003: register/deregister task definition, create/delete service, deploy, and rollback issue real ECS SDK commands', async () => {
  const calls = [];
  const clients = makeClients(calls);

  const td = await registerRealTaskDefinition(clients, 'ugondu-cor-fargate-tx1-task', 'ugondu-cor-fargate-tx1@sha256:' + 'a'.repeat(64));
  assert.match(td.id, /:task-definition\/ugondu-cor-fargate-tx1-task:1$/);
  const regCall = calls.find((c) => c.name === 'RegisterTaskDefinitionCommand');
  assert.equal(regCall.input.networkMode, 'awsvpc');
  assert.deepEqual(regCall.input.requiresCompatibilities, ['FARGATE']);
  assert.equal(regCall.input.executionRoleArn, 'arn:aws:iam::971671216490:role/ecsTaskExecutionRole');

  const svc = await createRealContainerService(clients, 'ugondu-cor-fargate-tx1-cluster', 'ugondu-cor-fargate-tx1-svc', td.id, 1);
  assert.match(svc.id, /:service\/ugondu-cor-fargate-tx1-cluster\/ugondu-cor-fargate-tx1-svc$/);
  assert.ok(calls.some((c) => c.name === 'CreateClusterCommand'));
  assert.ok(calls.some((c) => c.name === 'CreateServiceCommand'));

  const dep = await deployRealFargate(clients, {
    clusterName: 'ugondu-cor-fargate-tx1-cluster',
    serviceName: 'ugondu-cor-fargate-tx1-svc',
    taskDefinitionArn: 'arn:aws:ecs:eu-west-3:971671216490:task-definition/ugondu-cor-fargate-tx1-task:2'
  });
  assert.equal(dep.previousTaskDefinitionArn, td.id);

  await rollbackRealFargateDeployment(clients, dep);
  const updateCalls = calls.filter((c) => c.name === 'UpdateServiceCommand');
  assert.equal(updateCalls[1].input.taskDefinition, td.id);

  await deleteRealContainerService(clients, svc.id, 'ugondu-cor-fargate-tx1-cluster');
  await deregisterRealTaskDefinition(clients, td.id);
  assert.ok(calls.some((c) => c.name === 'DeleteServiceCommand' && c.input.force === true));
  assert.ok(calls.some((c) => c.name === 'DeleteClusterCommand'));
  assert.ok(calls.some((c) => c.name === 'DeregisterTaskDefinitionCommand'));

  await assert.rejects(() => rollbackRealFargateDeployment(clients, 'missing-prev-rev'), /FARGATE_ROLLBACK_PREVIOUS_REVISION_REQUIRED/);
});
