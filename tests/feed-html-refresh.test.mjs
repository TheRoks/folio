import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const source = readFileSync(
  new URL('../lib/infrastructure/postgres/database.ts', import.meta.url),
  'utf8',
);
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    esModuleInterop: true,
  },
}).outputText;
const calls = [];
class Pool {
  async connect() {
    return {
      async query(sql, values) {
        calls.push({ sql, values });
        return { rows: [] };
      },
      release() {
        calls.push({ sql: 'RELEASE' });
      },
    };
  }
}
const deps = {
  'server-only': {},
  './pool.mjs': { createPostgresPool: () => new Pool() },
};
const sandboxModule = { exports: {} };
vm.runInThisContext(`(function(require,module,exports,process){${compiled}\n})`)(
  (name) => deps[name],
  sandboxModule,
  sandboxModule.exports,
  process,
);

test('refresh updates formatted content without changing read, saved or board state', async () => {
  calls.length = 0;
  const result = await sandboxModule.exports.postgresDatabase('reader-1').from('articles').upsert(
    {
      user_id: 'reader-1',
      feed_id: 'feed-1',
      external_id: 'item-1',
      title: 'Article',
      content_html: '<p>Updated</p>',
    },
    { onConflict: 'feed_id,external_id', ignoreDuplicates: true, updateContentHtml: true },
  );
  assert.equal(result.error, null);
  const update = calls.find((call) => call.sql.startsWith('INSERT INTO "articles"'));
  assert.match(
    update.sql,
    /ON CONFLICT \(feed_id, external_id\) DO UPDATE SET title=EXCLUDED.title/,
  );
  assert.match(update.sql, /content_html=EXCLUDED.content_html/);
  assert.doesNotMatch(update.sql, /SET [^;]*is_read|SET [^;]*is_saved|board_articles/);
  assert(calls.some((call) => call.sql === 'SET LOCAL ROLE authenticated'));
  assert.deepEqual(calls.find((call) => call.sql.includes("set_config('feeds.user_id'"))?.values, [
    'reader-1',
  ]);
  assert(calls.some((call) => call.sql === 'COMMIT'));
});
