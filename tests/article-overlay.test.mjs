import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const require = createRequire(import.meta.url);
const preferences = require('../lib/domain/preferences.ts');

function compile(path, dependencies = {}) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;
  const componentModule = { exports: {} };
  const moduleRequire = (name) => (name in dependencies ? dependencies[name] : require(name));
  vm.runInThisContext(`(function(require,module,exports){${compiled}\n})`)(
    moduleRequire,
    componentModule,
    componentModule.exports,
  );
  return componentModule.exports;
}

const placeholders = compile('../app/_features/reader/components/list/loading-placeholders.tsx');
const dateContext = { useReaderDateFormatter: () => () => 'Jan 1, 2026' };
const boardMenu = {
  ArticleBoardMenu: () =>
    React.createElement(
      'div',
      null,
      React.createElement('button', { 'aria-label': 'Add to board' }),
      React.createElement('p', null, 'Loading boards…'),
      React.createElement('button', null, 'Create board'),
    ),
};
const articleActions = compile('../app/_features/reader/components/article/article-actions.tsx', {
  './article-board-menu': boardMenu,
});
const articleOverlay = compile('../app/_features/reader/components/article/article-overlay.tsx', {
  '../list/loading-placeholders': placeholders,
  './article-actions': articleActions,
  '../../reader-date-context': dateContext,
});
const preferencesDialog = compile(
  '../app/_features/reader/components/dialogs/preferences-dialog.tsx',
  {
    './modal': {
      __esModule: true,
      default: ({ children }) => React.createElement(React.Fragment, null, children),
    },
  },
);
const readerArticleRow = compile(
  '../app/_features/reader/components/article/reader-article-row.tsx',
  {
    'next/image': { __esModule: true, default: () => null },
    'next/dynamic': () => () => null,
    '../../reader-date-context': dateContext,
    '../list/loading-placeholders': placeholders,
  },
);
const readerListControls = compile(
  '../app/_features/reader/components/list/reader-list-controls.tsx',
  { './mark-all-control': { MarkAllControl: () => null } },
);
const readerSidebar = compile('../app/_features/reader/components/navigation/reader-sidebar.tsx', {
  './reader-sidebar-primary-nav': { ReaderSidebarPrimaryNav: () => null },
  './reader-sidebar-collections': { ReaderSidebarCollections: () => null },
  './reader-sidebar-account': { ReaderSidebarAccount: () => null },
});

const article = {
  id: 'a',
  feed_id: 'f',
  title: 'A story',
  url: 'https://example.com/story',
  excerpt: 'Summary',
  content: 'Article text',
  image_url: null,
  published_at: '2026-01-01T12:00:00Z',
  publisher_published_at: '2026-01-01T12:00:00Z',
  is_read: true,
  is_saved: false,
};

const renderOverlay = (extra = {}) =>
  renderToStaticMarkup(
    React.createElement(articleOverlay.ArticleOverlay, {
      article,
      source: 'Example',
      boards: [],
      error: '',
      action: async () => true,
      createBoard() {},
      onClose() {},
      ...extra,
    }),
  );

test('article opens as a labelled dialog with reading and close controls', () => {
  const html = renderOverlay();
  assert.match(html, /<dialog[^>]*aria-modal="true"[^>]*aria-labelledby="overlay-article-title"/);
  assert.match(html, /aria-label="Close article"/);
  assert.match(html, /<h1 id="overlay-article-title">A story<\/h1>/);
  assert.match(html, /Article text/);
  assert.match(html, /aria-label="Mark unread"/);
  assert.match(html, /aria-label="Save for later"/);
  assert.match(html, /Read original article/);
});

test('navigation buttons reflect available adjacent articles', () => {
  const html = renderOverlay({ onNext() {} });
  assert.match(html, /aria-label="Previous article" disabled/);
  assert.doesNotMatch(html, /aria-label="Next article" disabled/);
});

test('renders article formatting and falls back to plain text', () => {
  const html = renderOverlay({
    article: {
      ...article,
      content_html:
        '<p>Text with <strong>emphasis</strong> and <a href="https://example.com">a link</a>.</p>',
    },
  });
  assert.match(html, /<div class="article-rich-content"><p>Text with <strong>emphasis<\/strong>/);
  assert.match(html, /<a href="https:\/\/example.com">a link<\/a>/);
  assert.doesNotMatch(html, /<p class="reading-text">Article text<\/p>/);
  assert.match(renderOverlay(), /<p class="reading-text">Article text<\/p>/);
});

test('article row keeps reading and quick-action controls independent', () => {
  const html = renderToStaticMarkup(
    React.createElement(readerArticleRow.ReaderArticleRow, {
      article: { ...article, is_read: false },
      sourceTitle: 'Example',
      layout: 'magazine',
      selected: false,
      boards: [],
      busy: false,
      onOpen() {},
      onAction: async () => true,
      onCreateBoard() {},
    }),
  );
  const row = html.match(/<article class="article-row[^>]*>[\s\S]*?<\/article>/)?.[0];
  assert.ok(row);
  assert.match(row, /class="article-open"/);
  assert.match(row, /Unread/);
  assert.match(row, /aria-label="Mark read: A story"/);
  assert.match(row, /aria-label="Save for later: A story"/);
  assert.ok(row.indexOf('</button>') < row.indexOf('aria-label="Mark read: A story"'));
});

test('loading placeholders expose status and hide decorative shapes', () => {
  for (const [name, label] of [
    ['ArticleListLoading', 'Loading articles'],
    ['ReaderLoading', 'Loading your reading space'],
  ]) {
    const html = renderToStaticMarkup(React.createElement(placeholders[name]));
    assert.ok(html.includes(`aria-label="${label}"`));
    assert.match(html, /role="status"/);
    assert.match(html, /aria-hidden="true"/);
  }
});

test('audio and video enclosures have accessible native media controls', () => {
  const audio = renderOverlay({
    article: {
      ...article,
      enclosure_url: 'https://example.com/audio.mp3',
      enclosure_type: 'audio/mpeg',
    },
  });
  assert.match(audio, /<audio[^>]*controls/);
  assert.match(audio, /aria-label="Audio attachment"/);
  const video = renderOverlay({
    article: {
      ...article,
      enclosure_url: 'https://example.com/video.mp4',
      enclosure_type: 'video/mp4',
    },
  });
  assert.match(video, /<video[^>]*controls/);
  assert.match(video, /aria-label="Video attachment"/);
});

test('article metadata omits author email and includes publisher details', () => {
  const html = renderOverlay({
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

test('loading an article retains its title and provides an accessible placeholder', () => {
  const html = renderOverlay({ loading: true });
  assert.match(html, /aria-label="Loading article"/);
  assert.match(html, /<h1 id="overlay-article-title">A story<\/h1>/);
  assert.doesNotMatch(html, /Article text/);
});

test('failed refresh sources are grouped in the navigation sidebar', () => {
  const html = renderToStaticMarkup(
    React.createElement(readerSidebar.ReaderSidebar, {
      initial: {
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
      },
      email: 'reader@example.com',
      local: true,
      mobileNav: false,
      setMobileNav() {},
      view: { type: 'today' },
      listing: null,
      preferences: preferences.defaultPreferences,
      busy: false,
      expandedFolders: new Set(),
      onToggleFolder() {},
      onOpenFolder() {},
      onNavigate() {},
      onMarkRead: async () => {},
      onAction: async () => true,
      onRefreshFeed() {},
      onUnfollowSource() {},
      onAddSource() {},
      onImportOpml() {},
      onOpenPreferences() {},
      onCreate() {},
    }),
  );
  assert.match(html, /Refresh issues/);
  assert.match(html, /Example source/);
});

test('article view controls show all four accessible layouts', () => {
  const html = renderToStaticMarkup(
    React.createElement(readerListControls.ReaderListControls, {
      view: { type: 'today' },
      markReadAgeMenu: false,
      busy: false,
      markScope: async () => {},
      articleLayout: 'magazine',
      onChangeLayout() {},
      query: '',
      setQuery() {},
      category: '',
      setCategory() {},
      status: 'all',
      setStatus() {},
      sort: 'newest',
      setSort() {},
      listing: null,
      listKey: 'today',
      filteredCount: 1,
    }),
  );
  assert.match(html, /aria-label="Change article view"/);
  for (const option of ['Magazine', 'Cards', 'Article view', 'Title-only'])
    assert.ok(html.includes(option));
  assert.match(
    html,
    /<input(?=[^>]*name="article-layout")(?=[^>]*value="magazine")(?=[^>]*checked)[^>]*>/,
  );
  assert.match(html, /class="view-option selected"/);
});

test('preferences expose requested controls and reject invalid stored values', () => {
  const props = {
    value: preferences.defaultPreferences,
    tab: 'general',
    setTab() {},
    onChange() {},
    onClose() {},
  };
  const general = renderToStaticMarkup(
    React.createElement(preferencesDialog.PreferencesDialog, props),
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
    React.createElement(preferencesDialog.PreferencesDialog, { ...props, tab: 'appearance' }),
  );
  for (const label of ['Theme', 'Article font', 'Article text size', 'Title-only density'])
    assert.ok(appearance.includes(label));
  assert.match(appearance, /System preference/);
  const read = renderToStaticMarkup(
    React.createElement(preferencesDialog.PreferencesDialog, { ...props, tab: 'read' }),
  );
  for (const label of [
    'Mark loaded articles as read',
    'Automatically mark as read on scroll',
    'Mark as read with keyboard shortcuts',
    'Unread counts in navigation',
    'Mark all as read options',
  ])
    assert.ok(read.includes(label));
  assert.equal(preferences.defaultPreferences.autoMarkScroll, 'off');
  assert.equal(preferences.defaultPreferences.autoMarkKeyboard, false);
  assert.equal(preferences.isPreferenceValue('autoMarkScroll', 'article'), true);
  assert.equal(preferences.isPreferenceValue('autoMarkScroll', 'unknown'), false);
  const parsed = preferences.parsePreferences({
    startPage: 'folder',
    layout: 'cards',
    hideRead: true,
    size: 'large',
    theme: 'invalid',
  });
  assert.equal(parsed.startPage, 'folder');
  assert.equal(parsed.layout, 'cards');
  assert.equal(parsed.hideRead, true);
  assert.equal(parsed.size, 'large');
  assert.equal(parsed.theme, 'system');
  assert.deepEqual(preferences.parsePreferences(null), preferences.defaultPreferences);
});
