import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import { parseOpml } from '../lib/infrastructure/opml/index.ts';

const require = createRequire(import.meta.url);
const script = ts.transpileModule(
  readFileSync(new URL('../app/api/opml/import/route.ts', import.meta.url), 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
).outputText;
function handler({ authenticated = true, failImport = false } = {}) {
  const calls = [];
  const summary = { added: [{ id: 'new-feed', title: 'New source' }], skipped: 2, invalid: 0 };
  const deps = {
    'next/server': { NextResponse: { json: (value, init) => Response.json(value, init) } },
    '@/lib/infrastructure/auth/user-database': {
      userDatabase: async () => (authenticated ? { user: { id: 'test-user' } } : null),
    },
    '@/lib/infrastructure/opml': { parseOpml },
    '../opml-request': { readOpmlBody: (request) => request.text() },
    '@/lib/application/import-subscriptions': {
      importSubscriptions: async (document, store) => {
        calls.push({ document, store });
        if (failImport) throw new Error('simulated import failure');
        return summary;
      },
    },
    '@/lib/infrastructure/postgres/stores/subscription-import-store': {
      createPostgresSubscriptionImportStore: (userId) => ({ userId }),
    },
  };
  const sandboxModule = { exports: {} };
  vm.runInThisContext(`(function(require,module,exports){${script}\n})`)(
    (name) => deps[name] || require(name),
    sandboxModule,
    sandboxModule.exports,
  );
  return { post: sandboxModule.exports.POST, calls };
}
const doc = `<opml><body><outline text="Existing folder"><outline xmlUrl="https://existing.example/feed"/><outline title="New source" xmlUrl="https://new.example/feed"/></outline><outline xmlUrl="https://new.example/feed"/></body></opml>`;
const request = () =>
  new Request('http://127.0.0.1:3000/api/opml/import', { method: 'POST', body: doc });

test('passes parsed OPML and the authenticated account store to the import use case', async () => {
  const { post, calls } = handler();
  const response = await post(request());
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(result, {
    added: [{ id: 'new-feed', title: 'New source' }],
    skipped: 2,
    invalid: 0,
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].store.userId, 'test-user');
  assert.equal(calls[0].document.feeds.length, 2);
  assert.equal(calls[0].document.duplicates, 1);
});

test('rejects unauthenticated requests and returns import errors', async () => {
  const anonymous = handler({ authenticated: false });
  assert.equal((await anonymous.post(request())).status, 401);
  assert.equal(anonymous.calls.length, 0);
  const failed = handler({ failImport: true });
  assert.equal((await failed.post(request())).status, 400);
  assert.equal(failed.calls.length, 1);
});
