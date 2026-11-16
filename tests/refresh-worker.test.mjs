import test from 'node:test';
import assert from 'node:assert/strict';
import { isRefreshDue, refreshDueSources } from '../scripts/refresh-worker.mjs';
const now = new Date('2026-11-15T13:30:00Z');
test('scheduled refresh honors TTL and UTC skip hours and days', () => {
  const source = { last_refreshed_at: '2026-11-15T13:00:00Z', channel_metadata: { ttl: '60' } };
  assert.equal(isRefreshDue(source, now), false);
  assert.equal(isRefreshDue({ ...source, last_refreshed_at: '2026-11-15T12:00:00Z' }, now), true);
  assert.equal(
    isRefreshDue(
      { ...source, last_refreshed_at: null, channel_metadata: { skipHours: { hour: ['13'] } } },
      now,
    ),
    false,
  );
  assert.equal(
    isRefreshDue(
      { ...source, last_refreshed_at: null, channel_metadata: { skipDays: { day: ['Sunday'] } } },
      now,
    ),
    false,
  );
  assert.equal(
    isRefreshDue(
      { ...source, last_refreshed_at: '2026-11-15T13:20:00Z', channel_metadata: { ttl: '1' } },
      now,
    ),
    false,
  );
});
test('a second worker skips when the account lock is held', async () => {
  let released = false;
  const pool = {
    async connect() {
      return {
        async query(sql) {
          if (sql.includes('INSERT INTO public.refresh_locks')) return { rowCount: 0, rows: [] };
          return { rows: [] };
        },
        release() {
          released = true;
        },
      };
    },
  };
  assert.deepEqual(await refreshDueSources(pool, 'user-a', { now }), {
    skipped: true,
    refreshed: 0,
    failed: 0,
  });
  assert.equal(released, true);
});
