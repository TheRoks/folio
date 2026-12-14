import test from 'node:test';
import assert from 'node:assert/strict';
import { refreshSource } from '../scripts/refresh-all.mjs';

function setup(failAt) {
  const calls = [];
  const pool = {
    async connect() {
      return {
        async query(sql, values) {
          calls.push({ sql, values });
          if (failAt && sql.includes(failAt)) throw new Error('database failed');
          if (sql.startsWith('SELECT last_refreshed_at'))
            return { rowCount: 1, rows: [{ last_refreshed_at: null }] };
          return { rowCount: 1 };
        },
        release() {
          calls.push({ sql: 'RELEASE' });
        },
      };
    },
  };
  const feed = {
    title: 'Feed',
    site_url: 'https://example.com/',
    description: '',
    items: [
      {
        external_id: 'item',
        title: 'Article',
        url: 'https://example.com/item',
        content: 'Text',
        content_html: '<p>Text</p>',
        excerpt: 'Text',
        image_url: null,
        published_at: '2026-01-01T00:00:00Z',
      },
    ],
  };
  return { calls, pool, fetchSource: async () => feed };
}
const source = { id: 'feed-id', url: 'https://example.com/feed' };
test('refresh applies account RLS and updates article formatting without touching read or saved state', async () => {
  const { pool, calls, fetchSource } = setup();
  assert.equal(await refreshSource(pool, 'user-id', source, fetchSource), 1);
  assert(calls.some((c) => c.sql === 'SET LOCAL ROLE authenticated'));
  assert.deepEqual(calls.find((c) => c.sql.includes("set_config('feeds.user_id'"))?.values, [
    'user-id',
  ]);
  const insert = calls.find((c) => c.sql.includes('INSERT INTO public.articles'));
  assert.match(insert.sql, /DO UPDATE\s+SET title=EXCLUDED.title/);
  assert.match(insert.sql, /content_html=EXCLUDED.content_html/);
  assert.doesNotMatch(insert.sql, /is_read|is_saved|board_articles/);
  assert.equal(insert.values[0], 'user-id');
  assert.equal(insert.values[1], 'feed-id');
  assert(calls.some((c) => c.sql === 'COMMIT'));
  assert(calls.some((c) => c.sql === 'RELEASE'));
});
test('a database error rolls back the source without recording a successful refresh', async () => {
  const { pool, calls, fetchSource } = setup('INSERT INTO public.articles');
  await assert.rejects(refreshSource(pool, 'user-id', source, fetchSource), /database failed/);
  assert(calls.some((c) => c.sql === 'ROLLBACK'));
  assert(!calls.some((c) => c.sql === 'COMMIT'));
  assert(!calls.some((c) => c.sql.startsWith('UPDATE public.feeds')));
  assert(calls.some((c) => c.sql === 'RELEASE'));
});
