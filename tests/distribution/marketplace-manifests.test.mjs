import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

test('DIST-001: GoReleaser config includes archives, sboms, nfpms (deb/rpm), brews, and scoops', () => {
  const goreleaser = fs.readFileSync(path.join(ROOT, '.goreleaser.yml'), 'utf8');
  assert.ok(goreleaser.includes('sboms:'), '.goreleaser.yml must define sboms');
  assert.ok(goreleaser.includes('nfpms:'), '.goreleaser.yml must define nfpms');
  assert.ok(goreleaser.includes('- deb') && goreleaser.includes('- rpm'), '.goreleaser.yml must define deb and rpm');
  assert.ok(goreleaser.includes('brews:'), '.goreleaser.yml must define brews');
  assert.ok(goreleaser.includes('scoops:'), '.goreleaser.yml must define scoops');
  assert.ok(goreleaser.includes('assets/brand/desktop/app-icon.png'), '.goreleaser.yml must package official desktop icon');
  assert.ok(goreleaser.includes('assets/brand/web/ugondu-symbol.svg'), '.goreleaser.yml must package official SVG symbol');
});

test('DIST-002: All package manager manifests, templates, scripts, and desktop branding files exist', () => {
  const requiredFiles = [
    'packaging/brand/ugondu.desktop',
    'packaging/winget/AirRoofers.Ugondu.template.yaml',
    'packaging/chocolatey/ugondu.nuspec',
    'packaging/chocolatey/tools/chocolateyinstall.ps1',
    'packaging/chocolatey/tools/chocolateyuninstall.ps1',
    'packaging/snap/snapcraft.yaml',
    'packaging/flatpak/eu.airroofers.Ugondu.yml',
    'assets/brand/desktop/app-icon.png',
    'assets/brand/web/ugondu-logo.svg',
    'assets/brand/web/ugondu-symbol.svg',
  ];
  for (const rel of requiredFiles) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing required distribution/brand file: ${rel}`);
  }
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
