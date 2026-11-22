export type ReaderAction =
  | { action: 'setArticleRead'; id: string; read: boolean }
  | { action: 'setArticleSaved'; id: string; saved: boolean }
  | { action: 'markRead'; feedId: string }
  | { action: 'markRead'; folderId: string }
  | { action: 'createFolder'; name: string }
  | { action: 'createBoard'; name: string }
  | { action: 'renameFolder'; id: string; name: string }
  | { action: 'deleteFolder'; id: string }
  | { action: 'moveFeed'; id: string; folderId: string | null }
  | { action: 'moveFeeds'; ids: string[]; folderId: string | null }
  | { action: 'renameFeed'; id: string; name: string }
  | { action: 'deleteFeed'; id: string }
  | { action: 'deleteFeeds'; ids: string[] }
  | { action: 'boardArticle'; boardId: string; articleId: string; add: boolean };

export interface ReaderActionStore {
  setArticleRead(id: string, read: boolean): Promise<void>;
  setArticleSaved(id: string, saved: boolean): Promise<void>;
  markFeedRead(feedId: string): Promise<void>;
  markFolderRead(folderId: string): Promise<void>;
  createFolder(name: string): Promise<void>;
  createBoard(name: string): Promise<void>;
  renameFolder(id: string, name: string): Promise<void>;
  deleteFolder(id: string): Promise<void>;
  moveFeed(id: string, folderId: string | null): Promise<void>;
  moveFeeds(ids: string[], folderId: string | null): Promise<void>;
  renameFeed(id: string, name: string): Promise<void>;
  deleteFeed(id: string): Promise<void>;
  deleteFeeds(ids: string[]): Promise<void>;
  setBoardArticle(boardId: string, articleId: string, add: boolean): Promise<void>;
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function requireId(value: unknown, label = 'item'): string {
  if (typeof value !== 'string' || !uuid.test(value)) throw new Error(`Choose a valid ${label}.`);
  return value;
}

function requireName(value: unknown): string {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name || name.length > 100) throw new Error('Enter a name of up to 100 characters.');
  return name;
}

function requireIds(value: unknown): string[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 1000)
    throw new Error('Choose between 1 and 1,000 sources.');
  return [...new Set(value.map((id) => requireId(id, 'source')))];
}

export function parseReaderAction(input: unknown): ReaderAction {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new Error('Invalid action request.');
  const body = input as Record<string, unknown>;
  switch (body['action']) {
    case 'setArticleRead':
      if (typeof body['read'] !== 'boolean') throw new Error('Invalid article read update.');
      return { action: 'setArticleRead', id: requireId(body['id'], 'article'), read: body['read'] };
    case 'setArticleSaved':
      if (typeof body['saved'] !== 'boolean') throw new Error('Invalid saved article update.');
      return {
        action: 'setArticleSaved',
        id: requireId(body['id'], 'article'),
        saved: body['saved'],
      };
    case 'markRead':
      if (body['feedId'])
        return { action: 'markRead', feedId: requireId(body['feedId'], 'source') };
      if (body['folderId'])
        return { action: 'markRead', folderId: requireId(body['folderId'], 'folder') };
      throw new Error('Choose a source or folder.');
    case 'createFolder':
      return { action: 'createFolder', name: requireName(body['name']) };
    case 'createBoard':
      return { action: 'createBoard', name: requireName(body['name']) };
    case 'renameFolder':
      return {
        action: 'renameFolder',
        id: requireId(body['id'], 'folder'),
        name: requireName(body['name']),
      };
    case 'deleteFolder':
      return { action: 'deleteFolder', id: requireId(body['id'], 'folder') };
    case 'moveFeed':
      return {
        action: 'moveFeed',
        id: requireId(body['id'], 'source'),
        folderId: body['folderId'] ? requireId(body['folderId'], 'folder') : null,
      };
    case 'moveFeeds':
      return {
        action: 'moveFeeds',
        ids: requireIds(body['ids']),
        folderId: body['folderId'] ? requireId(body['folderId'], 'folder') : null,
      };
    case 'renameFeed':
      return {
        action: 'renameFeed',
        id: requireId(body['id'], 'source'),
        name: requireName(body['name']),
      };
    case 'deleteFeed':
      return { action: 'deleteFeed', id: requireId(body['id'], 'source') };
    case 'deleteFeeds':
      return { action: 'deleteFeeds', ids: requireIds(body['ids']) };
    case 'boardArticle':
      if (typeof body['add'] !== 'boolean') throw new Error('Invalid board update.');
      return {
        action: 'boardArticle',
        boardId: requireId(body['boardId'], 'board'),
        articleId: requireId(body['articleId'], 'article'),
        add: body['add'],
      };
    default:
      throw new Error('Unknown action.');
  }
}

type ActionHandlers = {
  [K in ReaderAction['action']]: (
    action: Extract<ReaderAction, { action: K }>,
    store: ReaderActionStore,
  ) => Promise<void>;
};

const handlers: ActionHandlers = {
  setArticleRead: (action, store) => store.setArticleRead(action.id, action.read),
  setArticleSaved: (action, store) => store.setArticleSaved(action.id, action.saved),
  markRead: (action, store) =>
    'feedId' in action ? store.markFeedRead(action.feedId) : store.markFolderRead(action.folderId),
  createFolder: (action, store) => store.createFolder(action.name),
  createBoard: (action, store) => store.createBoard(action.name),
  renameFolder: (action, store) => store.renameFolder(action.id, action.name),
  deleteFolder: (action, store) => store.deleteFolder(action.id),
  moveFeed: (action, store) => store.moveFeed(action.id, action.folderId),
  moveFeeds: (action, store) => store.moveFeeds(action.ids, action.folderId),
  renameFeed: (action, store) => store.renameFeed(action.id, action.name),
  deleteFeed: (action, store) => store.deleteFeed(action.id),
  deleteFeeds: (action, store) => store.deleteFeeds(action.ids),
  boardArticle: (action, store) =>
    store.setBoardArticle(action.boardId, action.articleId, action.add),
};

export function performReaderAction(action: ReaderAction, store: ReaderActionStore) {
  const handler = handlers[action.action] as (
    action: ReaderAction,
    store: ReaderActionStore,
  ) => Promise<void>;
  return handler(action, store);
}
