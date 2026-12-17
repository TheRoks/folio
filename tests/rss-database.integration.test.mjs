import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import pg from 'pg';
import { parseFeed, decodeFeed } from '../lib/infrastructure/publisher-feeds/index.ts';
import * as imageUtils from '../lib/infrastructure/publisher-feeds/article-image.ts';
import { refreshSource } from '../scripts/refresh-all.mjs';
import { refreshDueSources } from '../scripts/refresh-worker.mjs';
import * as refreshStatus from '../lib/application/refresh-errors.mjs';
import * as refreshFailureStore from '../lib/infrastructure/postgres/refresh-failure-store.mjs';

const require = createRequire(import.meta.url);
loadEnvFile('.env.local');
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 3000,
});
const owner = `integration-${randomUUID()}`,
  other = `integration-${randomUUID()}`;
function load(file, deps) {
  const src = readFileSync(new URL(file, import.meta.url), 'utf8');
  const js = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  const mod = { exports: {} };
  vm.runInThisContext(`(function(require,module,exports){${js}\n})`)(
    (name) => (name in deps ? deps[name] : require(name)),
    mod,
    mod.exports,
  );
  return mod.exports;
}
const subscription = load('../lib/domain/subscription.ts', {});
const transaction = load('../lib/infrastructure/postgres/transaction.ts', { 'server-only': {} });
const readerRefreshRevision = load(
  '../lib/infrastructure/postgres/queries/reader-refresh-revision.ts',
  {
    'server-only': {},
    '../database': { postgresPool: () => pool },
    '../transaction': transaction,
  },
);
let revisionUser = owner;
const revisionRoute = load('../app/api/feeds/revision/route.ts', {
  '@/lib/infrastructure/auth/user-database': {
    userDatabase: async () => (revisionUser ? { user: { id: revisionUser } } : null),
  },
  '@/lib/infrastructure/postgres/queries/reader-refresh-revision': readerRefreshRevision,
});
const sourceRevision = async () => {
  const response = await revisionRoute.GET();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  return (await response.json()).revision;
};
const persistence = load('../lib/infrastructure/postgres/persistence/feed-refresh.ts', {});
const feedIngestion = load('../lib/application/feed-ingestion.ts', {
  '../domain/subscription.ts': subscription,
});
const feedIngestionStore = load('../lib/infrastructure/postgres/stores/feed-ingestion-store.ts', {
  'server-only': {},
  '@/lib/infrastructure/postgres/database': { postgresPool: () => pool },
  '../refresh-failure-store.mjs': refreshFailureStore,
  '@/lib/infrastructure/postgres/transaction': transaction,
  '@/lib/domain/subscription': subscription,
  '@/lib/infrastructure/postgres/persistence/feed-refresh': persistence,
});
const preferences = load('../lib/domain/preferences.ts', {});
const managePreferences = load('../lib/application/manage-preferences.ts', {
  '../domain/preferences': preferences,
});
const preferencesStore = load('../lib/infrastructure/postgres/stores/reader-preferences-store.ts', {
  'server-only': {},
  '@/lib/infrastructure/postgres/database': { postgresPool: () => pool },
  '@/lib/infrastructure/postgres/transaction': transaction,
  '@/lib/domain/preferences': preferences,
});
const articleSelection = load('../lib/infrastructure/postgres/queries/article-selection.ts', {
  'server-only': {},
});
const htmlEntities = load('../lib/infrastructure/content/html-entities.ts', {});
const articleQueries = load('../lib/infrastructure/postgres/queries/articles.ts', {
  'server-only': {},
  '@/lib/infrastructure/publisher-feeds/article-image': imageUtils,
  '@/lib/infrastructure/postgres/queries/article-selection': articleSelection,
  '@/lib/infrastructure/content/html-entities': htmlEntities,
  '@/lib/infrastructure/postgres/transaction': transaction,
});
const dbModule = load('../lib/infrastructure/postgres/database.ts', {
  'server-only': {},
  './pool.mjs': { createPostgresPool: () => pool },
  pg: {
    Pool: class {
      connect() {
        return pool.connect();
      }
    },
  },
});
let currentFeed;
let feedError;
const userDatabase = async () => ({ user: { id: owner }, db: dbModule.postgresDatabase(owner) });
const route = load('../app/api/feeds/route.ts', {
  '@/lib/infrastructure/auth/user-database': { userDatabase },
  '@/lib/infrastructure/auth/server': { configured: () => true },
  '@/lib/infrastructure/publisher-feeds': {
    fetchFeed: async () => {
      if (feedError) throw feedError;
      return currentFeed;
    },
  },
  '@/lib/infrastructure/postgres/database': { postgresPool: () => pool },
  '@/lib/infrastructure/postgres/stores/feed-ingestion-store': feedIngestionStore,
  '@/lib/application/refresh-errors.mjs': refreshStatus,
  '@/lib/application/feed-ingestion': feedIngestion,
  '@/lib/infrastructure/postgres/refresh-failure-store.mjs': refreshFailureStore,
});
const actionsRoute = load('../app/api/actions/route.ts', {
  '@/lib/infrastructure/auth/user-database': { userDatabase },
  '@/lib/infrastructure/postgres/stores/reader-action-store': load(
    '../lib/infrastructure/postgres/stores/reader-action-store.ts',
    { 'server-only': {} },
  ),
  '@/lib/application/reader-actions': load('../lib/application/reader-actions.ts', {}),
});
const listRoute = load('../app/api/articles/route.ts', {
  '@/lib/infrastructure/publisher-feeds/article-image': imageUtils,
  '@/lib/infrastructure/auth/user-database': {
    userDatabase: async () => ({ user: { id: owner } }),
  },
  '@/lib/infrastructure/postgres/database': { postgresPool: () => pool },
  '@/lib/infrastructure/postgres/queries/articles': articleQueries,
});
let preferencesUser = owner;
const preferencesRoute = load('../app/api/preferences/route.ts', {
  '@/lib/infrastructure/auth/user-database': {
    userDatabase: async () => (preferencesUser ? { user: { id: preferencesUser } } : null),
  },
  '@/lib/application/manage-preferences': managePreferences,
  '@/lib/infrastructure/postgres/stores/reader-preferences-store': preferencesStore,
});
const savePreferences = (body) =>
  preferencesRoute.POST(
    new Request('http://localhost/api/preferences', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  );
const call = (body) =>
  route.POST(
    new Request('http://localhost/api/feeds', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  );
const xml = (body) =>
  `<?xml version="1.0" encoding="ISO-8859-1"?><rss version="2.0"><channel><title>Café</title>${body}</channel></rss>`;
const item = (title, extra = '') =>
  `<item><guid isPermaLink="false">same-id</guid><title>${title}</title>${extra}</item>`;
async function asUser(user, fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SET LOCAL ROLE authenticated');
    await client.query("SELECT set_config('feeds.user_id',$1,true)", [user]);
    const r = await fn(client);
    await client.query('COMMIT');
    return r;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

test('real PostgreSQL: empty subscription, both refresh paths, metadata and two-account isolation', async () => {
  try {
    preferencesUser = null;
    assert.equal(
      (await savePreferences({ mode: 'update', key: 'theme', value: 'dark' })).status,
      401,
    );
    preferencesUser = owner;
    let prefResponse = await savePreferences({
      mode: 'import',
      settings: { layout: 'cards', theme: 'dark' },
    });
    assert.equal(prefResponse.status, 200);
    assert.equal((await prefResponse.json()).settings.layout, 'cards');
    prefResponse = await savePreferences({
      mode: 'update',
      key: 'sort',
      value: 'oldest',
      user_id: other,
    });
    assert.equal(prefResponse.status, 200);
    const updatedPrefs = (await prefResponse.json()).settings;
    assert.equal(updatedPrefs.layout, 'cards');
    assert.equal(updatedPrefs.sort, 'oldest');
    prefResponse = await savePreferences({
      mode: 'update',
      key: 'autoMarkScroll',
      value: 'article',
    });
    assert.equal((await prefResponse.json()).settings.autoMarkScroll, 'article');
    assert.equal(
      (await savePreferences({ mode: 'update', key: 'autoMarkScroll', value: 'invalid' })).status,
      400,
    );
    prefResponse = await savePreferences({ mode: 'import', settings: { layout: 'titles' } });
    assert.equal((await prefResponse.json()).settings.layout, 'cards');
    assert.equal(
      (await savePreferences({ mode: 'update', key: 'sort', value: 'popular' })).status,
      400,
    );
    assert.equal(
      (
        await asUser(other, (c) =>
          c.query('SELECT user_id FROM reader_preferences WHERE user_id=$1', [owner]),
        )
      ).rowCount,
      0,
    );
    preferencesUser = other;
    assert.equal(
      (await savePreferences({ mode: 'update', key: 'theme', value: 'light' })).status,
      200,
    );
    preferencesUser = owner;
    assert.equal(
      (
        await asUser(owner, (c) =>
          c.query('SELECT settings FROM reader_preferences WHERE user_id=$1', [owner]),
        )
      ).rows[0].settings.theme,
      'dark',
    );
    currentFeed = await parseFeed(
      decodeFeed(Buffer.from(xml(''), 'latin1')),
      'https://example.com/rss',
    );
    let response = await call({ url: 'https://example.com/rss' });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).count, 0);
    const feed = (
      await asUser(owner, (c) => c.query('SELECT id,title FROM feeds WHERE user_id=$1', [owner]))
    ).rows[0];
    assert.equal(feed.title, 'Café');
    revisionUser = null;
    assert.equal((await revisionRoute.GET()).status, 401);
    revisionUser = other;
    const otherRevision = await sourceRevision();
    revisionUser = owner;
    const emptyFeedRevision = await sourceRevision();
    assert.notEqual(emptyFeedRevision, otherRevision);
    feedError = new Error('Request returned HTTP 404.');
    response = await call({ feedId: feed.id });
    assert.equal(response.status, 400);
    const failedFeedRevision = await sourceRevision();
    assert.notEqual(failedFeedRevision, emptyFeedRevision);
    assert.equal((await call({ feedId: feed.id })).status, 400);
    assert.equal(await sourceRevision(), failedFeedRevision);
    feedError = undefined;
    assert.equal(
      (
        await asUser(owner, (c) =>
          c.query('SELECT refresh_error_code FROM feeds WHERE id=$1', [feed.id]),
        )
      ).rows[0].refresh_error_code,
      'not_found',
    );
    assert.equal(
      (
        await asUser(other, (c) =>
          c.query('SELECT refresh_error_code FROM feeds WHERE id=$1', [feed.id]),
        )
      ).rowCount,
      0,
    );
    currentFeed = await parseFeed(
      decodeFeed(
        Buffer.from(
          xml(
            item(
              'First',
              '<description><![CDATA[Old <img src="https://example.com/photo.jpg">]]></description><category domain="https://example.com">News</category><enclosure url="https://example.com/audio.mp3" type="audio/mpeg" length="42"/>',
            ),
          ),
          'latin1',
        ),
      ),
      'https://example.com/rss',
    );
    response = await call({ feedId: feed.id });
    assert.equal(response.status, 200);
    const firstArticleRevision = await sourceRevision();
    assert.notEqual(firstArticleRevision, failedFeedRevision);
    assert.equal(
      (
        await asUser(owner, (c) =>
          c.query('SELECT refresh_error_code FROM feeds WHERE id=$1', [feed.id]),
        )
      ).rows[0].refresh_error_code,
      null,
    );
    const story = (
      await asUser(owner, (c) => c.query('SELECT * FROM articles WHERE feed_id=$1', [feed.id]))
    ).rows[0];
    assert.equal(story.enclosure_type, 'audio/mpeg');
    assert.equal(story.image_url, 'https://example.com/photo.jpg');
    assert.deepEqual(story.categories, [{ name: 'News', domain: 'https://example.com' }]);
    await asUser(owner, (c) =>
      c.query('UPDATE articles SET image_url=NULL WHERE id=$1', [story.id]),
    );
    const list = await listRoute.GET(
      new Request('http://localhost/api/articles?view=all&category=news'),
    );
    const listed = await list.json();
    assert.equal(listed.total, 1);
    assert.equal(listed.articles[0].image_url, 'https://example.com/photo.jpg');
    assert.equal('image_candidate_html' in listed.articles[0], false);
    const noMatch = await listRoute.GET(
      new Request('http://localhost/api/articles?view=all&category=other'),
    );
    assert.equal((await noMatch.json()).total, 0);
    await asUser(owner, async (c) => {
      await c.query('UPDATE articles SET is_read=true,is_saved=true WHERE id=$1', [story.id]);
      const board = await c.query('INSERT INTO boards(user_id,name) VALUES($1,$2) RETURNING id', [
        owner,
        'RSS test',
      ]);
      await c.query('INSERT INTO board_articles(user_id,board_id,article_id) VALUES($1,$2,$3)', [
        owner,
        board.rows[0].id,
        story.id,
      ]);
    });
    assert.equal(
      (await asUser(other, (c) => c.query('SELECT id FROM articles WHERE id=$1', [story.id])))
        .rowCount,
      0,
    );
    assert.equal(
      (
        await asUser(other, (c) =>
          c.query('UPDATE articles SET is_read=false WHERE id=$1', [story.id]),
        )
      ).rowCount,
      0,
    );
    currentFeed = await parseFeed(
      decodeFeed(Buffer.from(xml(item('Changed', '<description>New</description>')), 'latin1')),
      'https://example.com/rss',
    );
    await refreshSource(
      pool,
      owner,
      { id: feed.id, url: 'https://example.com/rss' },
      async () => currentFeed,
    );
    const updatedArticleRevision = await sourceRevision();
    assert.notEqual(updatedArticleRevision, firstArticleRevision);
    const after = (
      await asUser(owner, (c) =>
        c.query(
          'SELECT title,content,enclosure_url,is_read,is_saved,categories FROM articles WHERE id=$1',
          [story.id],
        ),
      )
    ).rows[0];
    assert.equal(after.title, 'Changed');
    assert.equal(after.content, 'New');
    assert.equal(after.enclosure_url, null);
    assert.deepEqual(after.categories, []);
    assert.equal(after.is_read, true);
    assert.equal(after.is_saved, true);
    assert.equal(
      (
        await asUser(owner, (c) =>
          c.query('SELECT article_id FROM board_articles WHERE article_id=$1', [story.id]),
        )
      ).rowCount,
      1,
    );
    await asUser(owner, (c) =>
      c.query("UPDATE feeds SET last_refreshed_at=now()-interval '2 hours' WHERE id=$1", [feed.id]),
    );
    const scheduled = await refreshDueSources(pool, owner, {
      fetchSource: async () => currentFeed,
    });
    assert.equal(scheduled.refreshed, 1);
    assert.equal(await sourceRevision(), updatedArticleRevision);
    revisionUser = other;
    assert.equal(await sourceRevision(), otherRevision);
    revisionUser = owner;
    await asUser(owner, (c) =>
      c.query("UPDATE feeds SET last_refreshed_at=now()-interval '2 hours' WHERE id=$1", [feed.id]),
    );
    const failed = await refreshDueSources(pool, owner, {
      fetchSource: async () => {
        throw new Error('Request timed out.');
      },
    });
    assert.equal(failed.failed, 1);
    assert.equal(
      (
        await asUser(owner, (c) =>
          c.query('SELECT refresh_error_code FROM feeds WHERE id=$1', [feed.id]),
        )
      ).rows[0].refresh_error_code,
      'timeout',
    );
    const recovered = await refreshDueSources(pool, owner, {
      fetchSource: async () => currentFeed,
    });
    assert.equal(recovered.refreshed, 1);
    assert.equal(
      (
        await asUser(owner, (c) =>
          c.query('SELECT refresh_error_code FROM feeds WHERE id=$1', [feed.id]),
        )
      ).rows[0].refresh_error_code,
      null,
    );
    const url = 'https://example.com/rss';
    const duplicate = await call({ url: `${url}#latest` });
    assert.equal(duplicate.status, 400);
    assert.equal((await duplicate.json()).error, 'You already follow this source.');

    await asUser(other, (c) =>
      c.query('INSERT INTO feeds(user_id,url,title) VALUES($1,$2,$3)', [other, url, 'Other title']),
    );
    const removed = await actionsRoute.POST(
      new Request('http://localhost/api/actions', {
        method: 'POST',
        body: JSON.stringify({ action: 'deleteFeed', id: feed.id }),
      }),
    );
    assert.equal(removed.status, 200);
    assert.equal((await call({ url })).status, 200);
    const restored = await asUser(owner, (c) =>
      c.query('SELECT f.id,a.title FROM feeds f JOIN articles a ON a.feed_id=f.id WHERE f.url=$1', [
        url,
      ]),
    );
    assert.equal(restored.rowCount, 1);
    assert.notEqual(restored.rows[0].id, feed.id);
    assert.equal(restored.rows[0].title, 'Changed');
    assert.equal(
      (await asUser(other, (c) => c.query('SELECT title FROM feeds WHERE url=$1', [url]))).rows[0]
        .title,
      'Other title',
    );
  } finally {
    await asUser(other, async (c) => {
      await c.query('DELETE FROM reader_preferences WHERE user_id=$1', [other]);
      await c.query('DELETE FROM feeds WHERE user_id=$1', [other]);
    });
    await asUser(owner, async (c) => {
      await c.query('DELETE FROM reader_preferences WHERE user_id=$1', [owner]);
      await c.query('DELETE FROM board_articles WHERE user_id=$1', [owner]);
      await c.query('DELETE FROM boards WHERE user_id=$1', [owner]);
      await c.query('DELETE FROM feeds WHERE user_id=$1', [owner]);
    });
    await pool.end();
  }
});
