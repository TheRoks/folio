import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyRefreshError, refreshErrorMessages } from '../lib/application/refresh-errors.mjs';
test('classifies refresh failures without confusing transient errors with dead feeds', () => {
  for (const [message, code] of [
    ['Request returned HTTP 404.', 'not_found'],
    ['Request returned HTTP 403.', 'access_denied'],
    ['Request returned HTTP 429.', 'rate_limited'],
    ['Request timed out.', 'timeout'],
    ['Could not resolve the host.', 'dns'],
    ['This feed uses an unsupported or invalid text encoding.', 'encoding'],
    ['This source uses JSON Feed, which is not supported yet.', 'json_feed'],
  ]) {
    assert.equal(classifyRefreshError(new Error(message)), code);
    assert.ok(refreshErrorMessages[code]);
  }
});
