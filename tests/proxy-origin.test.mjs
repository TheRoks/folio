import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import { NextRequest, NextResponse } from 'next/server.js';
import { localRequestAllowed } from '../lib/infrastructure/http/local-origin.ts';

const require = createRequire(import.meta.url);
const compiled = ts.transpileModule(readFileSync(new URL('../proxy.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const deps = {
  'next/server': { NextResponse },
  '@/lib/infrastructure/auth/server': { localMode: () => true },
  '@/lib/infrastructure/http/local-origin': { localRequestAllowed },
};
const sandboxModule = { exports: {} };
vm.runInThisContext(`(function(require,module,exports){${compiled}\n})`)(
  (name) => deps[name] || require(name),
  sandboxModule,
  sandboxModule.exports,
);
const { proxy } = sandboxModule.exports;
process.env.BETTER_AUTH_URL = 'http://127.0.0.1:3000';

test('OPML upload is accepted when Next.js uses an internal localhost URL', () => {
  const request = new NextRequest('http://localhost:3000/api/opml/preview', {
    method: 'POST',
    headers: { host: '127.0.0.1:3000', origin: 'http://127.0.0.1:3000' },
  });
  assert.notEqual(request.nextUrl.origin, request.headers.get('origin'));
  assert.equal(proxy(request).status, 200);
});

test('cross-origin OPML upload is rejected with a JSON error', async () => {
  const request = new NextRequest('http://localhost:3000/api/opml/preview', {
    method: 'POST',
    headers: { host: '127.0.0.1:3000', origin: 'https://attacker.example' },
  });
  const response = proxy(request);
  assert.equal(response.status, 403);
  assert.match((await response.json()).error, /Invalid origin/);
});
