import test from 'node:test';
import assert from 'node:assert/strict';
import { localRequestAllowed } from '../lib/infrastructure/http/local-origin.ts';

const local = 'http://127.0.0.1:3000';
test('accepts a browser request using the configured local host and origin', () => {
  assert.equal(localRequestAllowed(local, '127.0.0.1:3000', local), true);
  assert.equal(localRequestAllowed(local, '127.0.0.1:3000', null), true);
});
test('rejects a different origin, different host, and non-local configurations', () => {
  assert.equal(localRequestAllowed(local, '127.0.0.1:3000', 'http://localhost:3000'), false);
  assert.equal(localRequestAllowed(local, '127.0.0.1:3000', 'https://attacker.example'), false);
  assert.equal(localRequestAllowed(local, 'localhost:3000', local), false);
  assert.equal(
    localRequestAllowed('http://attacker.example', 'attacker.example', 'http://attacker.example'),
    false,
  );
  assert.equal(localRequestAllowed(undefined, '127.0.0.1:3000', local), false);
});
