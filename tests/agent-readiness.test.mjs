import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
const require = createRequire(import.meta.url);

function compileFile(path) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const compiledModule = { exports: {} };
  vm.runInThisContext(`(function(require,module,exports){${compiled}\n})`)(
    (name) => (name === '@/lib/marketing/site-copy' ? { siteUrl } : require(name)),
    compiledModule,
    compiledModule.exports,
  );
  return compiledModule.exports;
}

const { homepageContent, getHomepageMarkdown, siteUrl, trustPages } = compileFile(
  '../lib/marketing/site-copy.ts',
);
const { negotiateRepresentation, notFoundResponse } = compileFile(
  '../lib/agent/content-negotiation.ts',
);

function compileMarketingPage(path) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;
  const component = { exports: {} };
  vm.runInThisContext(`(function(require,module,exports){${compiled}\n})`)(
    (name) =>
      name === '@/lib/marketing/site-copy'
        ? { homepageContent, siteUrl, trustPages }
        : name === 'next/headers'
          ? { headers: async () => new Headers({ 'x-nonce': 'test-nonce' }) }
          : name === 'next/link'
            ? {
                __esModule: true,
                default: ({ href, children, ...props }) =>
                  React.createElement('a', { href, ...props }, children),
              }
            : require(name),
    component,
    component.exports,
  );
  return component.exports.default;
}

test('Accept negotiation honors media types, quality values, specificity, and order', () => {
  assert.equal(negotiateRepresentation('text/markdown'), 'markdown');
  assert.equal(negotiateRepresentation('text/html'), 'html');
  assert.equal(negotiateRepresentation('text/markdown, text/html;q=0.8'), 'markdown');
  assert.equal(negotiateRepresentation('text/html;q=0.9, text/markdown;q=0.8'), 'html');
  assert.equal(negotiateRepresentation('text/markdown;q=0, */*;q=1'), 'html');
  assert.equal(negotiateRepresentation('text/*'), 'html');
  assert.equal(negotiateRepresentation('application/json'), 'not-acceptable');
  assert.equal(negotiateRepresentation(null), 'html');
});

test('unknown pages return a Markdown 404 when requested', async () => {
  const response = notFoundResponse(
    new Request('https://folio.theroks.com/this-page-does-not-exist', {
      headers: { Accept: 'text/markdown' },
    }),
  );
  const body = await response.text();

  assert.equal(response.status, 404);
  assert.match(response.headers.get('content-type') ?? '', /^text\/markdown; charset=utf-8$/);
  assert.match(response.headers.get('vary') ?? '', /\baccept\b/i);
  assert.ok(body.length >= 20);
  assert.match(body, /could not be found/i);
  assert.match(body, /\[Public sitemap\]\(https:\/\/folio\.theroks\.com\/sitemap\.xml\)/);
});

test('unknown pages keep an HTML 404 and reject unsupported representations', async () => {
  const html = notFoundResponse(
    new Request('https://folio.theroks.com/missing', { headers: { Accept: 'text/html' } }),
  );
  const unsupported = notFoundResponse(
    new Request('https://folio.theroks.com/missing', { headers: { Accept: 'application/json' } }),
  );

  assert.equal(html.status, 404);
  assert.match(html.headers.get('content-type') ?? '', /^text\/html; charset=utf-8$/);
  assert.match(html.headers.get('vary') ?? '', /\baccept\b/i);
  assert.equal(unsupported.status, 406);
  assert.match(unsupported.headers.get('vary') ?? '', /\baccept\b/i);
});

test('homepage is meaningful in server-rendered HTML and includes product structured data', async () => {
  const Page = compileMarketingPage('../app/(marketing)/page.tsx');
  const markup = renderToStaticMarkup(await Page());
  const visibleText = markup
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(?:amp|lt|gt|quot|#x27|#39);/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const jsonLd = markup.match(
    /<script type="application\/ld\+json" nonce="test-nonce">([\s\S]*?)<\/script>/,
  );

  assert.ok(visibleText.length >= 500, `homepage copy was only ${visibleText.length} characters`);
  assert.match(markup, /<h1[^>]*>A quieter way to read the web\.<\/h1>/);
  assert.match(markup, /href="\/reader"/);
  assert.match(markup, /SAMPLE READING LIST/);
  const previewStoryCount = (markup.match(/class="preview-story"/g) ?? []).length;
  const displayedStoryCount = markup.match(
    /class="preview-count"><span aria-hidden="true">(\d+)<\/span>/,
  )?.[1];
  assert.equal(displayedStoryCount, String(previewStoryCount).padStart(2, '0'));
  assert.ok(jsonLd, 'homepage JSON-LD is present');
  const structuredData = JSON.parse(jsonLd[1]);
  assert.ok(structuredData['@graph'].some((item) => item['@type'] === 'SoftwareApplication'));
  assert.ok(structuredData['@graph'].some((item) => item['@type'] === 'Organization'));
  assert.match(getHomepageMarkdown(), /^# Folio/m);
  assert.ok(getHomepageMarkdown().length >= 500);
});

test('trust pages contain substantive copy and llms.txt gives specific agent guidance', () => {
  const expectedTitles = {
    about: 'About Folio',
    contact: 'Contact Folio',
    privacy: 'Privacy at Folio',
  };

  for (const [name, page] of Object.entries(trustPages)) {
    const content = page.sections.map((section) => `${section.heading} ${section.body}`).join(' ');
    assert.ok(content.length >= 500, `${name} content was only ${content.length} characters`);

    const Component = compileMarketingPage(`../app/(marketing)/${name}/page.tsx`);
    const markup = renderToStaticMarkup(React.createElement(Component));
    const renderedText = markup
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    assert.match(markup, new RegExp(`<h1[^>]*>${expectedTitles[name]}<\\/h1>`));
    assert.ok(
      renderedText.length >= 500,
      `${name} rendered only ${renderedText.length} characters`,
    );
  }

  const llms = readFileSync(new URL('../public/llms.txt', import.meta.url), 'utf8');
  assert.match(llms, /^# Folio\n/m);
  assert.match(llms, /^## When to use this$/m);
  assert.match(llms, /RSS, Atom, or JSON Feed subscriptions/);
  assert.match(llms, /should not call private application endpoints/);
});

test('sitemap lists public pages with last-modified dates and robots excludes reader routes', () => {
  const sitemap = compileFile('../app/sitemap.ts').default;
  const robots = compileFile('../app/robots.ts').default;
  const entries = sitemap();
  assert.deepEqual(
    entries.map(({ url }) => url),
    ['', '/about', '/contact', '/privacy'].map((path) => `${siteUrl}${path}`),
  );
  assert.ok(entries.every((entry) => entry.lastModified instanceof Date));
  const policy = robots();
  assert.equal(policy.sitemap, `${siteUrl}/sitemap.xml`);
  assert.ok(policy.rules.disallow.includes('/reader'));
  assert.ok(policy.rules.disallow.includes('/api/'));
});
