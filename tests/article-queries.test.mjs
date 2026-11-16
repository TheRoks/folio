import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
const require = createRequire(import.meta.url);
const articleId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const folderId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
function load(path, overrides) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const holder = { exports: {} };
  vm.runInThisContext(`(function(require,module,exports){${compiled}\n})`)(
    (name) => (name in overrides ? overrides[name] : require(name)),
    holder,
    holder.exports,
  );
  return holder.exports;
}
function fixture(authenticated = true) {
  const queries = [];
  const client = {
    async query(sql, args) {
      queries.push({ sql, args });
      if (sql.includes('GROUP BY feed_id')) return { rows: [{ feed_id: folderId, count: 3 }] };
      if (sql.includes('count(*)::int AS count')) return { rows: [{ count: 51 }] };
      if (sql.startsWith('SELECT a.id'))
        return {
          rows: Array.from({ length: 51 }, (_, i) => ({
            id: i === 49 ? articleId : `item-${i}`,
            feed_id: folderId,
            title: `Story ${i}`,
            url: null,
            excerpt: 'A summary',
            image_url: null,
            image_candidate_html: null,
            image_base_site: null,
            image_base_feed: 'https://example.com/feed',
            published_at: new Date('2026-11-16T10:00:00.000Z'),
            publisher_published_at: null,
            is_read: false,
            is_saved: false,
          })),
        };
      return { rows: [] };
    },
    release() {},
  };
  const pool = { connect: async () => client };
  const transaction = {
    async withUserTransaction(databasePool, userId, work) {
      const connection = await databasePool.connect();
      try {
        await connection.query('BEGIN');
        await connection.query('SET LOCAL ROLE authenticated');
        await connection.query("SELECT set_config('feeds.user_id', $1, true)", [userId]);
        const result = await work(connection);
        await connection.query('COMMIT');
        return result;
      } catch (error) {
        await connection.query('ROLLBACK');
        throw error;
      } finally {
        connection.release();
      }
    },
  };
  const selection = load('../lib/infrastructure/postgres/queries/article-selection.ts', {
    'server-only': {},
  });
  const articles = load('../lib/infrastructure/postgres/queries/articles.ts', {
    'server-only': {},
    '@/lib/infrastructure/publisher-feeds/article-image': require('../lib/infrastructure/publisher-feeds/article-image.ts'),
    '@/lib/infrastructure/postgres/queries/article-selection': selection,
    '@/lib/infrastructure/content/html-entities': require('../lib/infrastructure/content/html-entities.ts'),
    '@/lib/infrastructure/postgres/transaction': transaction,
  });
  const route = load('../app/api/articles/route.ts', {
    '@/lib/infrastructure/auth/user-database': {
      userDatabase: async () => (authenticated ? { user: { id: 'user-one' } } : null),
    },
    '@/lib/infrastructure/postgres/database': { postgresPool: () => pool },
    '@/lib/infrastructure/postgres/queries/articles': articles,
  });
  return { route, queries };
}
test('article list scopes queries to authenticated user and applies filters with a cursor', async () => {
  const { route, queries } = fixture();
  const response = await route.GET(
    new Request(
      `http://localhost/api/articles?view=folder&id=${folderId}&status=unread&sort=oldest&q=hello%25&cursor=${articleId}`,
    ),
  );
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  const result = await response.json();
  assert.equal(result.articles.length, 50);
  assert.equal(result.total, 51);
  assert.equal(result.nextCursor, articleId);
  assert.ok(queries.some((q) => q.sql.includes('set_config') && q.args[0] === 'user-one'));
  const page = queries.find((q) => q.sql.startsWith('SELECT a.id'));
  assert.match(page.sql, /f.folder_id/);
  assert.match(page.sql, /a.is_read/);
  assert.match(page.sql, /ILIKE/);
  assert.match(page.sql, /ORDER BY a.published_at ASC,a.id ASC/);
  assert.ok(page.args.includes('%hello\\%%'));
  assert.ok(page.args.includes(articleId));
});
test('article list rejects unauthenticated requests and malformed identifiers', async () => {
  const noAuth = fixture(false);
  assert.equal(
    (await noAuth.route.GET(new Request('http://localhost/api/articles?view=all'))).status,
    401,
  );
  assert.equal(noAuth.queries.length, 0);
  const auth = fixture();
  assert.equal(
    (await auth.route.GET(new Request('http://localhost/api/articles?view=feed&id=bad'))).status,
    400,
  );
  assert.equal(auth.queries.length, 0);
});
test('article body is fetched for the signed-in user and sanitized before returning', async () => {
  const filters = [];
  const db = {
    from(table) {
      return {
        select() {
          return this;
        },
        eq(field, value) {
          filters.push([table, field, value]);
          return this;
        },
        async single() {
          return table === 'articles'
            ? {
                data: {
                  content: 'text',
                  content_html: '<p>story</p>',
                  url: 'https://example.com/a',
                  feed_id: folderId,
                },
                error: null,
              }
            : { data: { url: 'https://example.com/feed' }, error: null };
        },
      };
    },
  };
  const route = load('../app/api/articles/[id]/route.ts', {
    '@/lib/infrastructure/auth/user-database': {
      userDatabase: async () => ({ user: { id: 'user-one' }, db }),
    },
    '@/lib/infrastructure/content/html-entities': require('../lib/infrastructure/content/html-entities.ts'),
    '@/lib/infrastructure/content/rich-content': {
      sanitizeArticleHtml: (html, base) => `${base}:${html}`,
    },
  });
  const response = await route.GET(new Request('http://localhost'), {
    params: Promise.resolve({ id: articleId }),
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.equal((await response.json()).content_html, 'https://example.com/a:<p>story</p>');
  assert.ok(
    filters.some(
      ([table, field, value]) =>
        table === 'articles' && field === 'user_id' && value === 'user-one',
    ),
  );
  assert.ok(
    filters.some(
      ([table, field, value]) => table === 'feeds' && field === 'user_id' && value === 'user-one',
    ),
  );
});
