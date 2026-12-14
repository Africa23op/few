import test from 'node:test';
import assert from 'node:assert/strict';
import { extractFileNameFromUrl, isJarZipHeader } from './jarDownload';

test('isJarZipHeader accepts valid PK ZIP/JAR magic bytes and rejects HTML', () => {
  const jarBytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
  assert.equal(isJarZipHeader(jarBytes), true);

  const htmlBytes = new TextEncoder().encode('<!doctype html><html><title>Cookie check</title>');
  assert.equal(isJarZipHeader(htmlBytes), false);

  assert.equal(isJarZipHeader(new Uint8Array([0x50, 0x4b])), false);
});

test('extractFileNameFromUrl extracts jar filename cleanly', () => {
  assert.equal(
    extractFileNameFromUrl('/downloads/UndeadNights-2.1.4-Fabric-mc1.21.11-patched.jar'),
    'UndeadNights-2.1.4-Fabric-mc1.21.11-patched.jar'
  );
  assert.equal(
    extractFileNameFromUrl('/downloads/mod.jar?v=2#top'),
    'mod.jar'
  );
  assert.equal(
    extractFileNameFromUrl(''),
    'UndeadNights-2.1.4-Fabric-mc1.21.11-patched.jar'
  );
});
