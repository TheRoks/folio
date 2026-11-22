import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import pg from 'pg';
const require = createRequire(import.meta.url);
loadEnvFile('.env.local');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
function load(file, dependencies = {}) {
  const source = readFileSync(new URL(file, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const moduleHolder = { exports: {} };
  vm.runInThisContext(`(function(require,module,exports){${compiled}\n})`)(
    (name) => (name in dependencies ? dependencies[name] : require(name)),
    moduleHolder,
    moduleHolder.exports,
  );
  return moduleHolder.exports;
}
const articleSelection = load('../lib/infrastructure/postgres/queries/article-selection.ts', {
  'server-only': {},
});
const transaction = load('../lib/infrastructure/postgres/transaction.ts', { 'server-only': {} });
const markArticlesRead = load('../lib/infrastructure/postgres/commands/mark-articles-read.ts', {
  'server-only': {},
  '@/lib/infrastructure/postgres/queries/article-selection': articleSelection,
  '@/lib/infrastructure/postgres/transaction': transaction,
});
const owner = `read-test-${randomUUID()}`,
  other = `read-test-${randomUUID()}`;
let user = owner;
const source = readFileSync(new URL('../app/api/mark-read/route.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const moduleHolder = { exports: {} };
const dependencies = {
  '@/lib/infrastructure/auth/user-database': {
    userDatabase: async () => (user ? { user: { id: user } } : null),
  },
  '@/lib/infrastructure/postgres/database': { postgresPool: () => pool },
  '@/lib/infrastructure/postgres/commands/mark-articles-read': markArticlesRead,
};
vm.runInThisContext(`(function(require,module,exports){${compiled}\n})`)(
  (name) => dependencies[name] || require(name),
  moduleHolder,
  moduleHolder.exports,
);
const mark = (body) =>
  moduleHolder.exports.POST(
    new Request('http://localhost/api/mark-read', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  );
async function asUser(id, fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SET LOCAL ROLE authenticated');
    await client.query("SELECT set_config('feeds.user_id',$1,true)", [id]);
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
test('bulk mark read respects scope, date, filters, and account isolation', async () => {
  try {
    const data = await asUser(owner, async (c) => {
      const folder = (
        await c.query('INSERT INTO folders(user_id,name) VALUES($1,$2) RETURNING id', [
          owner,
          'test folder',
        ])
      ).rows[0].id;
      const feed = (
        await c.query(
          'INSERT INTO feeds(user_id,folder_id,url,title) VALUES($1,$2,$3,$4) RETURNING id',
          [owner, folder, `https://example.com/${randomUUID()}`, 'Test feed'],
        )
      ).rows[0].id;
      const ids = [];
      for (const [title, age, categories] of [
        ['Old news', 10, '[{"name":"News"}]'],
        ['Recent news', 1, '[{"name":"News"}]'],
        ['Old culture', 10, '[{"name":"Culture"}]'],
      ]) {
        const result = await c.query(
          `INSERT INTO articles(user_id,feed_id,external_id,title,published_at,categories) VALUES($1,$2,$3,$4,now()-($5::int * interval '1 day'),$6::jsonb) RETURNING id`,
          [owner, feed, randomUUID(), title, age, categories],
        );
        ids.push(result.rows[0].id);
      }
      return { folder, feed, ids };
    });
    const otherId = await asUser(other, async (c) => {
      const feed = (
        await c.query('INSERT INTO feeds(user_id,url,title) VALUES($1,$2,$3) RETURNING id', [
          other,
          `https://example.com/${randomUUID()}`,
          'Other',
        ])
      ).rows[0].id;
      return (
        await c.query(
          'INSERT INTO articles(user_id,feed_id,external_id,title) VALUES($1,$2,$3,$4) RETURNING id',
          [other, feed, randomUUID(), 'Private'],
        )
      ).rows[0].id;
    });
    user = null;
    assert.equal((await mark({ view: 'all' })).status, 401);
    user = owner;
    assert.equal((await mark({ view: 'ids', ids: ['not-a-uuid'] })).status, 400);
    assert.equal((await mark({ view: 'all', olderDays: 999 })).status, 400);
    const result = await mark({ view: 'folder', id: data.folder, olderDays: 7, category: 'news' });
    assert.equal(result.status, 200);
    assert.equal((await result.json()).count, 1);
    const rows = await asUser(owner, (c) =>
      c.query('SELECT id,is_read FROM articles WHERE user_id=$1 ORDER BY title', [owner]),
    );
    assert.equal(rows.rows.find((row) => row.id === data.ids[0]).is_read, true);
    assert.equal(rows.rows.find((row) => row.id === data.ids[1]).is_read, false);
    assert.equal(rows.rows.find((row) => row.id === data.ids[2]).is_read, false);
    const selected = await mark({ view: 'ids', ids: [data.ids[1], otherId] });
    assert.equal((await selected.json()).count, 1);
    assert.equal(
      (await asUser(other, (c) => c.query('SELECT is_read FROM articles WHERE id=$1', [otherId])))
        .rows[0].is_read,
      false,
    );
    const board = await asUser(owner, async (c) => {
      const result = await c.query('INSERT INTO boards(user_id,name) VALUES($1,$2) RETURNING id', [
        owner,
        'test board',
      ]);
      await c.query('INSERT INTO board_articles(user_id,board_id,article_id) VALUES($1,$2,$3)', [
        owner,
        result.rows[0].id,
        data.ids[2],
      ]);
      return result.rows[0].id;
    });
    const boardResult = await mark({ view: 'board', id: board, query: 'culture' });
    assert.equal((await boardResult.json()).count, 1);
    const rest = await mark({ view: 'feed', id: data.feed, query: 'culture' });
    assert.equal((await rest.json()).count, 0);
  } finally {
    await asUser(owner, async (c) => {
      await c.query('DELETE FROM board_articles WHERE user_id=$1', [owner]);
      await c.query('DELETE FROM boards WHERE user_id=$1', [owner]);
      await c.query('DELETE FROM feeds WHERE user_id=$1', [owner]);
      await c.query('DELETE FROM folders WHERE user_id=$1', [owner]);
    });
    await asUser(other, (c) => c.query('DELETE FROM feeds WHERE user_id=$1', [other]));
    await pool.end();
  }
});
