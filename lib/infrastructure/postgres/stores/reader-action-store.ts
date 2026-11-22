import 'server-only';
import type { postgresDatabase } from '@/lib/infrastructure/postgres/database';
import type { ReaderActionStore } from '@/lib/application/reader-actions';

type UserDatabase = ReturnType<typeof postgresDatabase>;

export function createPostgresReaderActionStore(
  db: UserDatabase,
  userId: string,
): ReaderActionStore {
  async function assert(result: { error: Error | null }) {
    if (result.error) throw result.error;
  }

  return {
    async setArticleRead(id, read) {
      await assert(
        await db.from('articles').update({ is_read: read }).eq('id', id).eq('user_id', userId),
      );
    },
    async setArticleSaved(id, saved) {
      await assert(
        await db.from('articles').update({ is_saved: saved }).eq('id', id).eq('user_id', userId),
      );
    },
    async markFeedRead(feedId) {
      await assert(
        await db
          .from('articles')
          .update({ is_read: true })
          .eq('user_id', userId)
          .eq('feed_id', feedId),
      );
    },
    async markFolderRead(folderId) {
      const feeds = await db
        .from('feeds')
        .select('id')
        .eq('user_id', userId)
        .eq('folder_id', folderId);
      if (feeds.error) throw feeds.error;
      const ids = (feeds.data as { id: string }[]).map((feed) => feed.id);
      if (!ids.length) return;
      await assert(
        await db
          .from('articles')
          .update({ is_read: true })
          .eq('user_id', userId)
          .in('feed_id', ids),
      );
    },
    async createFolder(name) {
      await assert(await db.from('folders').insert({ name, user_id: userId }));
    },
    async createBoard(name) {
      await assert(await db.from('boards').insert({ name, user_id: userId }));
    },
    async renameFolder(id, name) {
      await assert(await db.from('folders').update({ name }).eq('id', id).eq('user_id', userId));
    },
    async deleteFolder(id) {
      await assert(
        await db
          .from('feeds')
          .update({ folder_id: null })
          .eq('folder_id', id)
          .eq('user_id', userId),
      );
      await assert(await db.from('folders').delete().eq('id', id).eq('user_id', userId));
    },
    async moveFeed(id, folderId) {
      await assert(
        await db.from('feeds').update({ folder_id: folderId }).eq('id', id).eq('user_id', userId),
      );
    },
    async moveFeeds(ids, folderId) {
      await assert(
        await db.from('feeds').update({ folder_id: folderId }).in('id', ids).eq('user_id', userId),
      );
    },
    async renameFeed(id, name) {
      await assert(
        await db.from('feeds').update({ custom_title: name }).eq('id', id).eq('user_id', userId),
      );
    },
    async deleteFeed(id) {
      await assert(await db.from('feeds').delete().eq('id', id).eq('user_id', userId));
    },
    async deleteFeeds(ids) {
      await assert(await db.from('feeds').delete().in('id', ids).eq('user_id', userId));
    },
    async setBoardArticle(boardId, articleId, add) {
      const result = add
        ? await db
            .from('board_articles')
            .upsert({ user_id: userId, board_id: boardId, article_id: articleId })
        : await db
            .from('board_articles')
            .delete()
            .eq('user_id', userId)
            .eq('board_id', boardId)
            .eq('article_id', articleId);
      await assert(result);
    },
  };
}
