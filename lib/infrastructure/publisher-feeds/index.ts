import { downloadFeed } from './feed-transport.ts';
import { decodeFeed, parseFeed } from './rss-atom-parser.ts';
import { parseJsonFeed } from './json-feed-parser.ts';
import type { PublisherFeed } from '../../contracts/publisher-feed';

export { decodeFeed, parseFeed } from './rss-atom-parser.ts';
export { parseJsonFeed } from './json-feed-parser.ts';
export { fetchArticleImage } from './feed-transport.ts';

export async function fetchFeed(url: string, deadline?: number): Promise<PublisherFeed> {
  const { body, type } = await downloadFeed(url, deadline);
  const decoded = decodeFeed(body, type);
  const mediaType = type.split(';', 1)[0]?.trim().toLowerCase();
  if (
    mediaType === 'application/feed+json' ||
    mediaType === 'application/json' ||
    decoded.trimStart().startsWith('{')
  )
    return parseJsonFeed(decoded, url);
  return parseFeed(decoded, url);
}
