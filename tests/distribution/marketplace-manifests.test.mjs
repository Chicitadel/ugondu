import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validateDistributionChannels } from '../../scripts/distribution/validate-distribution-channels.mjs';
import { renderAllChannelManifests } from '../../scripts/distribution/render-channel-manifests.mjs';
import { resolveReleaseArchiveName, verifyArchiveDigest } from '../../packaging/npm-cli/install.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

test('DIST-001: GoReleaser config includes archives, sboms, nfpms (deb/rpm/apk), brews, and scoops', () => {
  const goreleaser = fs.readFileSync(path.join(ROOT, '.goreleaser.yml'), 'utf8');
  assert.ok(goreleaser.includes('name_template: "{{ incpatch .Version }}-next"'), 'GoReleaser v1.25 snapshot.name_template required');
  assert.ok(goreleaser.includes('sboms:'), '.goreleaser.yml must define sboms');
  assert.ok(goreleaser.includes('nfpms:'), '.goreleaser.yml must define nfpms');
  assert.ok(goreleaser.includes('- deb') && goreleaser.includes('- rpm') && goreleaser.includes('- apk'), '.goreleaser.yml must define deb, rpm, and apk');
  assert.ok(goreleaser.includes('brews:'), '.goreleaser.yml must define brews');
  assert.ok(goreleaser.includes('scoops:'), '.goreleaser.yml must define scoops');
  assert.ok(goreleaser.includes('assets/brand/desktop/app-icon.png'), '.goreleaser.yml must package official desktop icon');
  assert.ok(goreleaser.includes('assets/brand/web/ugondu-symbol.svg'), '.goreleaser.yml must package official SVG symbol');
});

test('DIST-002: All 21 channels (CH-00..CH-20) pass comprehensive registry, manifest, thin-client, and brand validation', () => {
  const res = validateDistributionChannels(ROOT);
  assert.equal(res.status, 'PASS');
  assert.equal(res.channelCount, 21);
});

test('DIST-003: OCI Dockerfiles carry official Air Roofers Ugondu branding labels and valid builder stage', () => {
  const serverDf = fs.readFileSync(path.join(ROOT, 'Dockerfile.server'), 'utf8');
  assert.ok(serverDf.includes('FROM node:20-alpine AS builder'), 'Dockerfile.server must declare FROM node:20-alpine AS builder');

  const dockerfiles = [
    'Dockerfile.cli',
    'Dockerfile.server',
    'server/billing-gateway/Dockerfile',
    'server/engine-core/Dockerfile',
    'server/event-bus/Dockerfile',
    'server/plugin-manager/Dockerfile',
    'server/repository-adapter/Dockerfile',
  ];
  for (const df of dockerfiles) {
    const src = fs.readFileSync(path.join(ROOT, df), 'utf8');
    assert.ok(src.includes('org.opencontainers.image.vendor="Air Roofers SASU"'), `${df} missing vendor label`);
    assert.ok(src.includes('eu.airroofers.brand.logo="assets/brand/web/ugondu-logo.svg"'), `${df} missing brand logo label`);
    assert.ok(src.includes('eu.airroofers.brand.primary_color="#02438d"'), `${df} missing primary color label`);
    assert.ok(src.includes('eu.airroofers.brand.accent_color="#f5ae04"'), `${df} missing accent color label`);
  }
});

test('DIST-004: Deterministic channel manifest renderer pins exact SHA-256 hashes and fails closed on missing artifacts', () => {
  const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'ugondu-dist-render-'));
  try {
    const h1 = '1'.repeat(64);
    const h2 = '2'.repeat(64);
    const h3 = '3'.repeat(64);
    const h4 = '4'.repeat(64);
    const h5 = 'a'.repeat(64);
    const h6 = 'b'.repeat(64);
    const checksums = [
      `${h1}  ugondu_Linux_x86_64.tar.gz`,
      `${h2}  ugondu_Linux_arm64.tar.gz`,
      `${h3}  ugondu_Darwin_x86_64.tar.gz`,
      `${h4}  ugondu_Darwin_arm64.tar.gz`,
      `${h5}  ugondu_Windows_x86_64.zip`,
      `${h6}  ugondu_Windows_arm64.zip`
    ].join('\n');

    const summary = renderAllChannelManifests({
      version: 'v1.0.0',
      checksumsText: checksums,
      outDir: tmpOut,
      rootDir: ROOT
    });
    assert.equal(summary.renderedFiles.length, 8);

    const brewRb = fs.readFileSync(path.join(tmpOut, 'homebrew-tap/Formula/ugondu.rb'), 'utf8');
    assert.ok(brewRb.includes(`sha256 "${h4}"`), 'Homebrew formula must pin Darwin arm64 SHA-256');
    const scoopJson = JSON.parse(fs.readFileSync(path.join(tmpOut, 'scoop-bucket/bucket/ugondu.json'), 'utf8'));
    assert.equal(scoopJson.architecture['64bit'].hash, h5);
    const wingetInst = fs.readFileSync(
      path.join(tmpOut, 'winget/manifests/a/AirRoofers/Ugondu/1.0.0/AirRoofers.Ugondu.installer.yaml'),
      'utf8'
    );
    assert.ok(wingetInst.includes(`InstallerSha256: ${h5.toUpperCase()}`));

    assert.throws(
      () => renderAllChannelManifests({ version: '1.0.0', checksumsText: `${h1}  ugondu_Linux_x86_64.tar.gz`, outDir: tmpOut, rootDir: ROOT }),
      /Missing verified SHA-256/
    );
  } finally {
    fs.rmSync(tmpOut, { recursive: true, force: true });
  }
});

test('DIST-005: Multi-registry OCI promotion dry-run and @airroofers/ugondu-cli SHA-256 tamper rejection succeed', () => {
  const dryOut = execFileSync(process.execPath, [
    path.join(ROOT, 'scripts/distribution/promote-oci-digests.mjs'),
    '--dry-run'
  ], { encoding: 'utf8' });
  assert.ok(dryOut.includes('[PASS]'));

  assert.equal(resolveReleaseArchiveName('win32', 'x64'), 'ugondu_Windows_x86_64.zip');
  assert.equal(resolveReleaseArchiveName('darwin', 'arm64'), 'ugondu_Darwin_arm64.tar.gz');
  assert.throws(
    () => verifyArchiveDigest(Buffer.from('tampered-payload'), '0'.repeat(64)),
    /SHA-256 mismatch/
  );
});
