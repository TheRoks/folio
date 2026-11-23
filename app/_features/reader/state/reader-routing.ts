import type { Data, ReaderView } from '@/lib/contracts/reader';

export type ReaderLocation = {
  view: ReaderView;
  organizerOpen: boolean;
  articleId: string | null;
};

type RouteData = Pick<Data, 'feeds' | 'folders' | 'boards'>;

function slugify(value: string) {
  return (
    value
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'untitled'
  );
}

export function readerViewPath(view: ReaderView, data: RouteData) {
  if (view.type === 'today') return '/today';
  if (view.type === 'all') return '/all';
  if (view.type === 'saved') return '/read-later';

  if (view.type === 'feed') {
    const feed = data.feeds.find((item) => item.id === view.id);
    return feed ? `/sources/${feed.id}/${slugify(feed.title)}` : '/all';
  }
  if (view.type === 'folder') {
    const folder = data.folders.find((item) => item.id === view.id);
    return folder ? `/folders/${folder.id}/${slugify(folder.name)}` : '/all';
  }
  const board = data.boards.find((item) => item.id === view.id);
  return board ? `/boards/${board.id}/${slugify(board.name)}` : '/all';
}

export function readerReturnPath(
  pathname: string | null,
  data: RouteData,
  defaultView: ReaderView,
) {
  const fallback = readerViewPath(defaultView, data);
  if (!pathname?.startsWith('/') || pathname.startsWith('//')) return fallback;

  const pathOnly = pathname.split(/[?#]/, 1)[0] || '/';
  const location = getReaderLocation(pathOnly, data, defaultView);
  return readerViewPath(location.view, data);
}

export function articlePath(articleId: string, title: string) {
  return `/articles/${articleId}/${slugify(title)}`;
}

export function getReaderLocation(
  pathname: string,
  data: RouteData,
  defaultView: ReaderView,
  returnPath?: string | null,
): ReaderLocation {
  const segments = pathname
    .split('/')
    .filter(Boolean)
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    });

  if (!segments.length) return { view: defaultView, organizerOpen: false, articleId: null };
  if (segments[0] === 'today' && segments.length === 1)
    return { view: { type: 'today' }, organizerOpen: false, articleId: null };
  if (segments[0] === 'all' && segments.length === 1)
    return { view: { type: 'all' }, organizerOpen: false, articleId: null };
  if (segments[0] === 'read-later' && segments.length === 1)
    return { view: { type: 'saved' }, organizerOpen: false, articleId: null };
  if (segments[0] === 'sources' && segments[1] === 'manage' && segments.length === 2) {
    const returnLocation = returnPath ? getReaderLocation(returnPath, data, defaultView) : null;
    return {
      view: returnLocation?.view ?? defaultView,
      organizerOpen: true,
      articleId: null,
    };
  }
  if (segments[0] === 'articles' && segments[1]) {
    const returnLocation = returnPath ? getReaderLocation(returnPath, data, defaultView) : null;
    return {
      view: returnLocation?.view ?? defaultView,
      organizerOpen: false,
      articleId: segments[1],
    };
  }

  if (segments[0] === 'sources' && segments[1]) {
    const feed = data.feeds.find((item) => item.id === segments[1]);
    if (feed) return { view: { type: 'feed', id: feed.id }, organizerOpen: false, articleId: null };
  }
  if (segments[0] === 'folders' && segments[1]) {
    const folder = data.folders.find((item) => item.id === segments[1]);
    if (folder)
      return { view: { type: 'folder', id: folder.id }, organizerOpen: false, articleId: null };
  }
  if (segments[0] === 'boards' && segments[1]) {
    const board = data.boards.find((item) => item.id === segments[1]);
    if (board)
      return { view: { type: 'board', id: board.id }, organizerOpen: false, articleId: null };
  }

  return { view: defaultView, organizerOpen: false, articleId: null };
}
