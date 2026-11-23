import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import { NextRequest, NextResponse } from 'next/server.js';
import { localRequestAllowed } from '../lib/infrastructure/http/local-origin.ts';

const require = createRequire(import.meta.url);
function compileFile(path) {
  const compiled = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const compiledModule = { exports: {} };
  vm.runInThisContext(`(function(require,module,exports){${compiled}\n})`)(
    require,
    compiledModule,
    compiledModule.exports,
  );
  return compiledModule.exports;
}
const agentContentNegotiation = compileFile('../lib/agent/content-negotiation.ts');
const siteCopy = compileFile('../lib/marketing/site-copy.ts');
const compiled = ts.transpileModule(readFileSync(new URL('../proxy.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const deps = {
  'next/server': { NextResponse },
  '@/lib/infrastructure/auth/server': { localMode: () => true },
  '@/lib/infrastructure/http/local-origin': { localRequestAllowed },
  './lib/agent/content-negotiation': agentContentNegotiation,
  './lib/marketing/site-copy': siteCopy,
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

test('homepage returns Markdown and Vary for an agent request', async () => {
  const request = new NextRequest('http://localhost:3000/', {
    headers: {
      host: '127.0.0.1:3000',
      origin: 'http://127.0.0.1:3000',
      accept: 'text/markdown',
    },
  });
  const response = proxy(request);

  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type') ?? '', /^text\/markdown; charset=utf-8$/);
  assert.match(response.headers.get('vary') ?? '', /\baccept\b/i);
  assert.match(await response.text(), /^# Folio/m);
});

test('homepage preserves Next navigation responses and rejects unsupported media types', async () => {
  const nextRequest = new NextRequest('http://localhost:3000/', {
    headers: {
      host: '127.0.0.1:3000',
      origin: 'http://127.0.0.1:3000',
      accept: 'text/x-component',
      rsc: '1',
    },
  });
  const nextResponse = proxy(nextRequest);
  assert.equal(nextResponse.status, 200);
  assert.match(nextResponse.headers.get('vary') ?? '', /\baccept\b/i);

  const unsupportedRequest = new NextRequest('http://localhost:3000/', {
    headers: {
      host: '127.0.0.1:3000',
      origin: 'http://127.0.0.1:3000',
      accept: 'application/json',
    },
  });
  const unsupportedResponse = proxy(unsupportedRequest);
  assert.equal(unsupportedResponse.status, 406);
  assert.match(unsupportedResponse.headers.get('vary') ?? '', /\baccept\b/i);
});
