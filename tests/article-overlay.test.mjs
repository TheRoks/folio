import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../app/reader.tsx', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    jsx: ts.JsxEmit.ReactJSX,
    esModuleInterop: true,
  },
}).outputText;
const holder = { exports: {} };
const placeholderSource = readFileSync(
  new URL('../app/loading-placeholders.tsx', import.meta.url),
  'utf8',
);
const placeholderCompiled = ts.transpileModule(placeholderSource, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    jsx: ts.JsxEmit.ReactJSX,
    esModuleInterop: true,
  },
}).outputText;
const placeholders = { exports: {} };
vm.runInThisContext(`(function(require,module,exports){${placeholderCompiled}\n})`)(
  require,
  placeholders,
  placeholders.exports,
);
const preferences = require('../app/preferences.ts');
function compileComponent(path, moduleRequire) {
  const componentSource = readFileSync(new URL(path, import.meta.url), 'utf8');
  const componentCompiled = ts.transpileModule(componentSource, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;
  const component = { exports: {} };
  vm.runInThisContext(`(function(require,module,exports){${componentCompiled}\n})`)(
    moduleRequire,
    component,
    component.exports,
  );
  return component.exports;
}
const modal = {
  __esModule: true,
  default: ({ children }) => React.createElement(React.Fragment, null, children),
};
const articleActions = compileComponent('../app/article-actions.tsx', require);
const componentRequire = (name) =>
  name === './loading-placeholders'
    ? placeholders.exports
    : name === './article-actions'
      ? articleActions
      : name === './modal'
        ? modal
        : name === './preferences'
          ? preferences
          : require(name);
const articleOverlay = compileComponent('../app/article-overlay.tsx', componentRequire);
const preferencesDialog = compileComponent('../app/preferences-dialog.tsx', componentRequire);
const fakeRequire = (name) =>
  name === './preferences'
    ? preferences
    : name === '@/lib/application/refresh-errors.mjs'
      ? { refreshErrorMessages: { other: 'Error' } }
      : name === './loading-placeholders'
        ? placeholders.exports
        : name === './reader-state'
          ? {
              articleListKey: (view, query, category, status, sort) =>
                JSON.stringify({
                  view: view.type,
                  id: view.id || '',
                  q: query,
                  category,
                  status,
                  sort,
                }),
              getInitialReaderView: () => ({ type: 'today' }),
            }
          : name === 'next/navigation'
            ? { useRouter: () => ({ refresh() {} }) }
            : name === './modal'
              ? modal
              : name === './opml-dialog'
                ? { __esModule: true, default: () => null }
                : require(name);
vm.runInThisContext(`(function(require,module,exports){${compiled}\n})`)(
  fakeRequire,
  holder,
  holder.exports,
);
holder.exports.ArticleOverlay = articleOverlay.ArticleOverlay;
holder.exports.PreferencesDialog = preferencesDialog.PreferencesDialog;
const article = {
  id: 'a',
  feed_id: 'f',
  title: 'A story',
  url: 'https://example.com/story',
  excerpt: 'Summary',
  content: 'Article text',
  image_url: null,
  published_at: '2026-01-01T12:00:00Z',
  is_read: true,
  is_saved: false,
};
const render = (extra) =>
  renderToStaticMarkup(
    React.createElement(holder.exports.ArticleOverlay, {
      article,
      source: 'Example',
      boards: [],
      memberships: [],
      error: '',
      action: async () => true,
      createBoard() {},
      onClose() {},
      ...extra,
    }),
  );

test('article opens as a labelled modal with reading and close controls', () => {
  const html = render({});
  assert.match(html, /<dialog[^>]*aria-modal="true"[^>]*aria-labelledby="overlay-article-title"/);
  assert.match(html, /aria-label="Close article"/);
  assert.match(html, /<h1 id="overlay-article-title">A story<\/h1>/);
  assert.match(html, /Article text/);
  assert.match(html, /aria-label="Mark unread"/);
  assert.match(html, /aria-label="Save for later"/);
  assert.match(html, /Read original article/);
});

test('navigation buttons reflect available adjacent articles', () => {
  const html = render({ onNext() {} });
  assert.match(html, /aria-label="Previous article" disabled/);
  assert.doesNotMatch(html, /aria-label="Next article" disabled/);
});

test('renders sanitized article formatting when available and keeps plain text as a fallback', () => {
  const html = render({
    article: {
      ...article,
      content_html:
        '<p>Text with <strong>emphasis</strong> and <a href="https://example.com">a link</a>.</p>',
    },
  });
  assert.match(html, /<div class="article-rich-content"><p>Text with <strong>emphasis<\/strong>/);
  assert.match(html, /<a href="https:\/\/example.com">a link<\/a>/);
  assert.doesNotMatch(html, /<p class="reading-text">Article text<\/p>/);
});

test('article list provides independent reading and quick-action controls', () => {
  const story = { ...article, published_at: new Date().toISOString(), is_read: false };
  const initial = {
    feeds: [{ id: 'f', title: 'Example', url: 'https://example.com/feed', folder_id: null }],
    folders: [],
    articles: [story],
    boards: [],
    memberships: [],
  };
  const html = renderToStaticMarkup(
    React.createElement(holder.exports.default, {
      initial,
      email: 'reader@example.com',
      local: true,
      initialListing: { articles: initial.articles, total: 1, counts: [], nextCursor: null },
      initialListingKey: JSON.stringify({
        view: 'today',
        id: '',
        q: '',
        category: '',
        status: 'all',
        sort: 'newest',
      }),
    }),
  );
  const row = html.match(/<article class="article-row[^>]*>[\s\S]*?<\/article>/)?.[0];
  assert.ok(row);
  assert.match(row, /class="article-open"/);
  assert.match(row, /Unread/);
  assert.match(row, /aria-label="Mark read: A story"/);
  assert.match(row, /aria-label="Save for later: A story"/);
  assert.ok(row.indexOf('</button>') < row.indexOf('aria-label="Mark read: A story"'));
  assert.match(html, /aria-label="Find a source or folder"/);
});

test('renders publisher metadata and media attachment without exposing author email', () => {
  const html = render({
    article: {
      ...article,
      author: 'writer@example.com (Writer)',
      categories: [{ name: 'News', domain: 'https://example.com' }],
      comments_url: 'https://example.com/comments',
      source_name: 'Original',
      source_url: 'https://example.com/rss',
      enclosure_url: 'https://example.com/audio.mp3',
      enclosure_type: 'audio/mpeg',
      enclosure_length: 1024,
    },
  });
  assert.match(html, /Writer/);
  assert.doesNotMatch(html, /writer@example.com/);
  assert.match(html, /News/);
  assert.match(html, /View comments/);
  assert.match(html, /Originally from/);
  assert.match(html, /audio\/mpeg/);
});

test('loading article presents an accessible placeholder while retaining its title', () => {
  const html = render({ loading: true });
  assert.match(html, /aria-label="Loading article"/);
  assert.match(html, /<h1 id="overlay-article-title">A story<\/h1>/);
  assert.doesNotMatch(html, /Article text/);
});

test('loading placeholders expose status and hide decorative shapes', () => {
  for (const [name, label] of [
    ['ArticleListLoading', 'Loading articles'],
    ['ReaderLoading', 'Loading your reading space'],
  ]) {
    const html = renderToStaticMarkup(React.createElement(placeholders.exports[name]));
    assert.ok(html.includes(`aria-label="${label}"`));
    assert.match(html, /role="status"/);
    assert.match(html, /aria-hidden="true"/);
  }
});

test('audio and video enclosures have accessible native media controls', () => {
  const audio = render({
    article: {
      ...article,
      enclosure_url: 'https://example.com/audio.mp3',
      enclosure_type: 'audio/mpeg',
    },
  });
  assert.match(audio, /<audio[^>]*controls/);
  assert.match(audio, /aria-label="Audio attachment"/);
  const video = render({
    article: {
      ...article,
      enclosure_url: 'https://example.com/video.mp4',
      enclosure_type: 'video/mp4',
    },
  });
  assert.match(video, /<video[^>]*controls/);
  assert.match(video, /aria-label="Video attachment"/);
});

test('shows a refresh issues overview when a source has a recorded failure', () => {
  const initial = {
    feeds: [
      {
        id: 'f',
        title: 'Example source',
        url: 'https://example.com/feed',
        folder_id: null,
        refresh_error_code: 'not_found',
      },
    ],
    folders: [],
    articles: [],
    boards: [],
    memberships: [],
  };
  const html = renderToStaticMarkup(
    React.createElement(holder.exports.default, {
      initial,
      email: 'reader@example.com',
      local: true,
    }),
  );
  assert.match(html, /Refresh issues/);
  assert.match(html, /Example source/);
});

test('provides the four article view choices with an accessible selected default', () => {
  const initial = { feeds: [], folders: [], articles: [], boards: [], memberships: [] };
  const html = renderToStaticMarkup(
    React.createElement(holder.exports.default, {
      initial,
      email: 'reader@example.com',
      local: true,
    }),
  );
  assert.match(html, /aria-label="Change article view"/);
  for (const option of ['Magazine', 'Cards', 'Article view', 'Title-only'])
    assert.ok(html.includes(option));
  assert.match(
    html,
    /<input(?=[^>]*name="article-layout")(?=[^>]*value="magazine")(?=[^>]*checked)[^>]*>/,
  );
  assert.match(html, /article-layout-magazine/);
});

test('preferences provide accessible settings without unsupported popularity sorting', () => {
  const props = {
    value: preferences.defaultPreferences,
    tab: 'general',
    setTab() {},
    onChange() {},
    onClose() {},
  };
  const general = renderToStaticMarkup(
    React.createElement(holder.exports.PreferencesDialog, props),
  );
  for (const label of [
    'Start page',
    'Default presentation',
    'Default sort',
    'Read articles',
    'Feeds without unread articles',
  ])
    assert.ok(general.includes(label));
  assert.doesNotMatch(general, /Most popular/);
  const appearance = renderToStaticMarkup(
    React.createElement(holder.exports.PreferencesDialog, { ...props, tab: 'appearance' }),
  );
  for (const label of ['Theme', 'Article font', 'Article text size', 'Title-only density'])
    assert.ok(appearance.includes(label));
  assert.match(appearance, /System preference/);
});

test('stored preference parsing accepts valid values and falls back for invalid data', () => {
  const actual = preferences.parsePreferences({
    startPage: 'folder',
    layout: 'cards',
    hideRead: true,
    size: 'large',
    theme: 'invalid',
  });
  assert.equal(actual.startPage, 'folder');
  assert.equal(actual.layout, 'cards');
  assert.equal(actual.hideRead, true);
  assert.equal(actual.size, 'large');
  assert.equal(actual.theme, 'system');
  assert.deepEqual(preferences.parsePreferences(null), preferences.defaultPreferences);
});

test('account menu contains a preferences control', () => {
  const initial = { feeds: [], folders: [], articles: [], boards: [], memberships: [] };
  const html = renderToStaticMarkup(
    React.createElement(holder.exports.default, {
      initial,
      email: 'reader@example.com',
      local: true,
    }),
  );
  assert.match(html, /<summary[^>]*aria-label="Account menu for reader@example.com"/);
  assert.match(html, /<button[^>]*>[^<]*(?:<svg[\s\S]*?<\/svg>)? Preferences<\/button>/);
});

test('mark as read preferences offer all requested options and default to off', () => {
  const html = renderToStaticMarkup(
    React.createElement(holder.exports.PreferencesDialog, {
      value: preferences.defaultPreferences,
      tab: 'read',
      setTab() {},
      onChange() {},
      onClose() {},
    }),
  );
  for (const label of [
    'Mark loaded articles as read',
    'Automatically mark as read on scroll',
    'Mark as read with keyboard shortcuts',
    'Unread counts in navigation',
    'Mark all as read options',
  ])
    assert.ok(html.includes(label));
  assert.equal(preferences.defaultPreferences.autoMarkScroll, 'off');
  assert.equal(preferences.defaultPreferences.autoMarkKeyboard, false);
  assert.equal(preferences.isPreferenceValue('autoMarkScroll', 'article'), true);
  assert.equal(preferences.isPreferenceValue('autoMarkScroll', 'unknown'), false);
});

test('reading toolbar exposes board, read-later and original-link actions', () => {
  const html = render({
    boards: [
      { id: 'board-1', name: 'Research' },
      { id: 'board-2', name: 'Ideas' },
    ],
    memberships: [{ board_id: 'board-1', article_id: 'a' }],
  });
  assert.match(html, /aria-label="Add to board"/);
  assert.match(html, /Loading boards…/);
  assert.match(html, /Create board/);
  assert.match(html, /aria-label="Save for later"/);
  assert.match(html, /aria-label="Copy original link"/);
  assert.ok(html.indexOf('aria-label="Add to board"') < html.indexOf('id="overlay-article-title"'));
});

test('reading toolbar reflects saved state and unavailable original links', () => {
  const html = render({ article: { ...article, is_saved: true, url: null } });
  assert.match(html, /aria-label="Remove from read later"/);
  assert.match(html, /aria-label="Copy original link" disabled/);
  assert.match(html, /Loading boards…/);
});
