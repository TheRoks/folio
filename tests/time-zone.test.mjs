import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidTimeZone, startOfDayInTimeZone } from '../lib/domain/time-zone.ts';

test('validates a browser time zone before using it for server rendering', () => {
  assert.equal(isValidTimeZone('Europe/Amsterdam'), true);
  assert.equal(isValidTimeZone('not/a-zone'), false);
  assert.equal(isValidTimeZone(null), false);
});

test('uses the local calendar day in a positive UTC offset', () => {
  assert.equal(
    startOfDayInTimeZone(new Date('2026-11-16T11:00:00.000Z'), 'Europe/Amsterdam'),
    '2026-11-15T23:00:00.000Z',
  );
});

test('uses the offset in effect at the start of a daylight-saving transition day', () => {
  assert.equal(
    startOfDayInTimeZone(new Date('2026-10-25T12:00:00.000Z'), 'Europe/Amsterdam'),
    '2026-10-24T22:00:00.000Z',
  );
});

test('falls back to UTC when the stored time zone is invalid', () => {
  assert.equal(
    startOfDayInTimeZone(new Date('2026-11-16T11:00:00.000Z'), 'not/a-zone'),
    '2026-11-16T00:00:00.000Z',
  );
});
