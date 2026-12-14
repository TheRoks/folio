import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const require = createRequire(import.meta.url);
function compileComponent(path, dependencies = {}) {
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
    (name) => (name in dependencies ? dependencies[name] : require(name)),
    component,
    component.exports,
  );
  return component.exports;
}
const preferences = require('../lib/domain/preferences.ts');
const readerDateContext = { useReaderDateFormatter: () => () => 'Jan 1' };
const placeholders = compileComponent(
  '../app/_features/reader/components/list/loading-placeholders.tsx',
);
const articleRichContent = compileComponent(
  '../app/_features/reader/components/article/article-rich-content.tsx',
);
const articleBoardMenu = compileComponent(
  '../app/_features/reader/components/article/article-board-menu.tsx',
);
const articleActions = compileComponent(
  '../app/_features/reader/components/article/article-actions.tsx',
  { './article-board-menu': articleBoardMenu },
);
const articleOverlay = compileComponent(
  '../app/_features/reader/components/article/article-overlay.tsx',
  {
    '../list/loading-placeholders': placeholders,
    './article-actions': articleActions,
    './article-rich-content': articleRichContent,
    '../../reader-date-context': readerDateContext,
  },
);
const modal = {
  __esModule: true,
  default: ({ children }) => React.createElement(React.Fragment, null, children),
};
const preferencesDialog = compileComponent(
  '../app/_features/reader/components/dialogs/preferences-dialog.tsx',
  { './modal': modal },
);
const dynamic = { __esModule: true, default: () => () => null };
const image = {
  __esModule: true,
  default: (props) => React.createElement('img', props),
};
const readerArticleRow = compileComponent(
  '../app/_features/reader/components/article/reader-article-row.tsx',
  {
    'next/dynamic': dynamic,
    'next/image': image,
    '../../reader-date-context': readerDateContext,
    '../list/loading-placeholders': placeholders,
  },
);
const readerArticleList = compileComponent(
  '../app/_features/reader/components/list/reader-article-list.tsx',
  {
    './loading-placeholders': placeholders,
    '../article/reader-article-row': readerArticleRow,
    '../../hooks/use-auto-mark-read': { useAutoMarkRead() {} },
  },
);
const readerSidebarNavItem = compileComponent(
  '../app/_features/reader/components/navigation/reader-sidebar-nav-item.tsx',
  {
    'next/link': {
      __esModule: true,
      default: ({ href, children, ...props }) =>
        React.createElement('a', { href, ...props }, children),
    },
  },
);
const readerSidebarPrimaryNav = compileComponent(
  '../app/_features/reader/components/navigation/reader-sidebar-primary-nav.tsx',
  { './reader-sidebar-nav-item': readerSidebarNavItem },
);
const emptyComponent = () => null;
const readerSidebar = compileComponent(
  '../app/_features/reader/components/navigation/reader-sidebar.tsx',
  {
    'next/link': {
      __esModule: true,
      default: ({ href, children, ...props }) =>
        React.createElement('a', { href, ...props }, children),
    },
    './reader-sidebar-primary-nav': { ReaderSidebarPrimaryNav: emptyComponent },
    './reader-sidebar-collections': { ReaderSidebarCollections: emptyComponent },
    './reader-sidebar-account': { ReaderSidebarAccount: emptyComponent },
    '../../state/reader-routing': { readerViewPath: () => '/all' },
  },
);
const readerSidebarAccount = compileComponent(
  '../app/_features/reader/components/navigation/reader-sidebar-account.tsx',
);
const readerListControls = compileComponent(
  '../app/_features/reader/components/list/reader-list-controls.tsx',
  { './mark-all-control': { MarkAllControl: emptyComponent } },
);
const holder = {
  exports: {
    ArticleOverlay: articleOverlay.ArticleOverlay,
    PreferencesDialog: preferencesDialog.PreferencesDialog,
  },
};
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
const renderArticleList = (extra = {}) => {
  const story = { ...article, published_at: new Date().toISOString(), is_read: false };
  const props = {
    initial: {
      feeds: [{ id: 'f', title: 'Example', url: 'https://example.com/feed', folder_id: null }],
      folders: [],
      boards: [],
    },
    view: { type: 'today' },
    waitingForFirstCheck: false,
    sourceCheckFailed: false,
    hasSearchFilters: false,
    status: 'all',
    articleLayout: 'magazine',
    selected: null,
    listing: {
      articles: [story],
      total: 1,
      counts: [],
      todayUnreadTotal: 1,
      nextCursor: null,
      key: 'today',
    },
    listingKey: 'today',
    filtered: [story],
    listError: '',
    loadingMore: false,
    loadMore: async () => {},
    busy: false,
    preferences: preferences.defaultPreferences,
    preferencesOpen: false,
    action: async () => true,
    setListing() {},
    setError() {},
    pendingArticleFields: { current: new Set() },
    autoReadSeen: { current: new Set() },
    listElement: { current: null },
    suppressAutoScroll: { current: false },
    onOpen() {},
    onCreateBoard() {},
    onRefreshFeed() {},
    refreshingFeed: false,
    onAddSource() {},
    setQuery() {},
    setCategory() {},
    setStatus() {},
    onMarkLoaded() {},
    ...extra,
  };
  return renderToStaticMarkup(React.createElement(readerArticleList.ReaderArticleList, props));
};
const sidebarProps = {
  initial: { feeds: [], folders: [], boards: [] },
  email: 'reader@example.com',
  local: true,
  mobileNav: false,
  setMobileNav() {},
  view: { type: 'today' },
  listing: null,
  preferences: { hideEmptyFeeds: false, hideEmptyBoards: false, markReadNav: false },
  busy: false,
  expandedFolders: new Set(),
  onToggleFolder() {},
  onOpenFolder() {},
  onRouteLink() {},
  onMarkRead() {},
  onAction: async () => true,
  onRefreshFeed() {},
  onUnfollowSource: async () => true,
  onAddSource() {},
  onImportOpml() {},
  onOpenPreferences() {},
  onCreate() {},
  onOpenOrganizer() {},
};
const renderSidebar = (extra = {}) =>
  renderToStaticMarkup(
    React.createElement(readerSidebar.ReaderSidebar, { ...sidebarProps, ...extra }),
  );
const renderControls = () =>
  renderToStaticMarkup(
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
      filteredCount: 0,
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
  const html = renderArticleList();
  const row = html.match(/<article class="article-row[^>]*>[\s\S]*?<\/article>/)?.[0];
  assert.ok(row);
  assert.match(row, /class="article-open"/);
  assert.match(row, /Unread/);
  assert.match(row, /aria-label="Mark read: A story"/);
  assert.match(row, /aria-label="Save for later: A story"/);
  assert.ok(row.indexOf('</button>') < row.indexOf('aria-label="Mark read: A story"'));
  assert.match(html, /article-layout-magazine/);
});

test('shows an empty Today without publisher activity', () => {
  const html = renderArticleList({
    filtered: [],
    listing: {
      articles: [],
      total: 0,
      counts: [],
      todayUnreadTotal: 0,
      nextCursor: null,
      key: 'today',
    },
  });
  assert.match(html, /You’re all caught up/);
  assert.doesNotMatch(html, /Checking|Gathering/);
  assert.doesNotMatch(html, /Loading articles/);
});

test('shows a quiet first-check state with a manual check for an empty source', () => {
  const html = renderArticleList({
    view: { type: 'feed', id: 'f' },
    filtered: [],
    waitingForFirstCheck: true,
  });
  assert.match(html, /Waiting for the first check/);
  assert.match(html, /Check now/);
});

test('Today navigation shows its unread count', () => {
  const html = renderToStaticMarkup(
    React.createElement(readerSidebarPrimaryNav.ReaderSidebarPrimaryNav, {
      view: { type: 'today' },
      listing: {
        articles: [],
        total: 0,
        counts: [],
        todayUnreadTotal: 2,
        nextCursor: null,
        key: 'today',
      },
      busy: false,
      markReadNav: false,
      onNavigate() {},
      onMarkRead() {},
    }),
  );
  assert.match(html, /aria-label="2 unread"/);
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
    const html = renderToStaticMarkup(React.createElement(placeholders[name]));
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
  const html = renderSidebar({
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
      boards: [],
    },
  });
  assert.match(html, /Refresh issues/);
  assert.match(html, /Example source/);
});

test('provides the four article view choices with an accessible selected default', () => {
  const html = renderControls();
  assert.match(html, /aria-label="Change article view"/);
  for (const option of ['Magazine', 'Cards', 'Article view', 'Title-only'])
    assert.ok(html.includes(option));
  assert.match(
    html,
    /<input(?=[^>]*name="article-layout")(?=[^>]*value="magazine")(?=[^>]*checked)[^>]*>/,
  );
  assert.match(renderArticleList(), /article-layout-magazine/);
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
  const html = renderToStaticMarkup(
    React.createElement(readerSidebarAccount.ReaderSidebarAccount, {
      email: 'reader@example.com',
      local: true,
      setMobileNav() {},
      onOpenPreferences() {},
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
