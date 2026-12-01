import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import {
  AddWorkerDockerNotes,
  GPUDriverMap,
  dockerEnvCommandMap,
  generateKubernetesEnvCommand,
  registerAddWokerCommandMap
} from '../gpu-driver';

const renderIntelDockerCommand = () =>
  registerAddWokerCommandMap[GPUDriverMap.INTEL]({
    gpu: GPUDriverMap.INTEL,
    image: 'gpustack/gpustack:example',
    server: 'https://gpustack.example',
    tag: 'example',
    token: 'fake-token',
    registrationInfo: {
      env: { GPUSTACK_TOKEN: 'fake-token' }
    }
  });

const parseDockerArgs = (command: string) => {
  const cleaned = command
    .trim()
    .replace(/\s+$/gm, '')
    .replace(/\\+$/, '');
  return execFileSync(
    'bash',
    ['-c', `set -e\nsudo() { printf '%s\\0' "$@"; }\n${cleaned}`],
    { encoding: 'utf8' }
  )
    .split('\0')
    .slice(0, -1);
};

test('Intel Docker worker registration enables CDI policy and mounts /var/run/cdi', () => {
  const args = parseDockerArgs(renderIntelDockerCommand());
  assert.ok(args.includes('GPUSTACK_RUNTIME_DOCKER_RESOURCE_INJECTION_POLICY=CDI'));
  assert.ok(args.includes('/var/run/cdi:/var/run/cdi'));
  assert.ok(!args.includes('--runtime'));
});

test('Intel Docker env check verifies DRM device nodes without requiring host xpu-smi', () => {
  const cmd = dockerEnvCommandMap[GPUDriverMap.INTEL];
  assert.ok(cmd.includes('/dev/dri/renderD*'));
  assert.ok(cmd.includes('/dev/dri/card*'));
  assert.ok(!cmd.includes('xpu-smi'));
});

test('Intel Kubernetes env check verifies ready nodes without requiring a RuntimeClass', () => {
  const cmd = generateKubernetesEnvCommand(GPUDriverMap.INTEL);
  assert.ok(cmd.includes('kubectl get nodes'));
  assert.ok(cmd.includes('Ready'));
  assert.ok(!cmd.includes('runtimeclass intel'));
});

test('Intel Docker worker notes include CDI guidance', () => {
  assert.deepEqual(AddWorkerDockerNotes[GPUDriverMap.INTEL], [
    'clusters.addworker.intelNotes'
  ]);
});
