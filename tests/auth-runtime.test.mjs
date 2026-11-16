import test from 'node:test';
import assert from 'node:assert/strict';
import { supportsAuthRuntime } from '../lib/infrastructure/auth/runtime.ts';

test('allows local development and Vercel production authentication', () => {
  assert.equal(supportsAuthRuntime('development', undefined), true);
  assert.equal(supportsAuthRuntime('production', 'production'), true);
});

test('keeps preview, test, and non-Vercel production authentication disabled', () => {
  assert.equal(supportsAuthRuntime('production', 'preview'), false);
  assert.equal(supportsAuthRuntime('production', 'development'), false);
  assert.equal(supportsAuthRuntime('production', undefined), false);
  assert.equal(supportsAuthRuntime('test', undefined), false);
});
