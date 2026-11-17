import Parser from 'rss-parser';
import { createHash } from 'node:crypto';
import { articleImageUrl, imageFromArticleHtml } from './article-image.ts';
import { decodeHtmlEntities } from '../content/html-entities.ts';
import type { PublisherFeed } from '../../contracts/publisher-feed';

const parser = new Parser({
  timeout: 10000,
  customFields: {
    item: [
      ['guid', 'rawGuid', { keepArray: true }],
      ['category', 'rawCategories', { keepArray: true }],
      ['source', 'rawSource', { keepArray: true }],
      ['media:thumbnail', 'rawThumbnails', { keepArray: true }],
      ['media:content', 'rawMedia', { keepArray: true }],
      ['media:group', 'rawMediaGroups', { keepArray: true }],
    ],
  },
});
const plain = (s?: string) =>
  decodeHtmlEntities(
    (s || '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  );
function safeUrl(value?: unknown) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

/** Uses an explicit ISO date in a dated blog slug when the feed omits its date. */
function dateFromDatedBlogUrl(value: string | null) {
  if (!value) return null;
  try {
    const match = new URL(value).pathname.match(/\/blog\/(\d{4}-\d{2}-\d{2})-[^/]+\/?$/);
    const date = match?.[1];
    if (!date) return null;

    // Noon UTC keeps the date stable in the reader's common time zones.
    const timestamp = new Date(`${date}T12:00:00.000Z`);
    return !Number.isNaN(timestamp.getTime()) && timestamp.toISOString().slice(0, 10) === date
      ? timestamp.toISOString()
      : null;
  } catch {
    return null;
  }
}

/** BOM takes precedence, followed by XML declaration, HTTP charset and UTF-8. */
export function decodeFeed(body: Buffer, contentType = '') {
  let encoding: string | undefined;
  if (body[0] === 0xff && body[1] === 0xfe) encoding = 'utf-16le';
  else if (body[0] === 0xfe && body[1] === 0xff) encoding = 'utf-16be';
  else if (body[0] === 0xef && body[1] === 0xbb && body[2] === 0xbf) encoding = 'utf-8';
  else if (body[0] === 0 && body[1] === 0x3c) encoding = 'utf-16be';
  else if (body[0] === 0x3c && body[1] === 0) encoding = 'utf-16le';
  else
    encoding =
      body
        .subarray(0, 512)
        .toString('latin1')
        .match(/<\?xml[^>]*encoding\s*=\s*["']([^"']+)/i)?.[1] ||
      contentType.match(/charset\s*=\s*["']?([^;\s"']+)/i)?.[1] ||
      'utf-8';
  try {
    return new TextDecoder(encoding, { fatal: true }).decode(body);
  } catch {
    throw new Error('This feed uses an unsupported or invalid text encoding.');
  }
}
export async function parseFeed(xml: string, url: string): Promise<PublisherFeed> {
  let parsed;
  try {
    parsed = await parser.parseString(xml);
  } catch {
    throw new Error('This URL did not return a valid RSS or Atom feed.');
  }
  return {
    title: plain(parsed.title) || new URL(url).hostname,
    site_url: safeUrl(parsed.link),
    description: plain(parsed.description),
    channel_metadata: JSON.stringify({
      language: parsed['language'] || null,
      copyright: parsed['copyright'] || null,
      image: safeUrl(parsed.image?.url),
      ttl: parsed['ttl'] || null,
      skipHours: parsed['skipHours'] || null,
      skipDays: parsed['skipDays'] || null,
    }),
    truncated: parsed.items.length > 500,
    items: parsed.items.slice(0, 500).map((item) => {
      const entry = item as typeof item & {
        id?: string;
        'content:encoded'?: string;
        author?: string;
        comments?: string;
      };
      const rawGuid = item.rawGuid?.[0];
      const guid = typeof rawGuid === 'string' ? rawGuid : rawGuid?._;
      const guidIsLink =
        rawGuid && typeof rawGuid === 'object'
          ? String(rawGuid.$?.isPermaLink ?? 'true').toLowerCase() !== 'false'
          : true;
      const link = safeUrl(item.link) || (guidIsLink ? safeUrl(guid) : null);
      const contentHtml =
        entry['content:encoded'] || item.content || item.contentSnippet || item.summary || '';
      const identity =
        item.guid ||
        link ||
        (item.title
          ? `${item.title}|${item.isoDate || item.pubDate || ''}`
          : `${item.isoDate || item.pubDate || ''}|${contentHtml}`);
      const content = plain(contentHtml);
      const categories = (item.rawCategories || [])
        .map((category: string | { _: string; $?: { domain?: string } }) =>
          typeof category === 'string'
            ? { name: category, domain: null }
            : { name: category._ || '', domain: category.$?.domain || null },
        )
        .filter((category: { name: string }) => category.name);
      const source = item.rawSource?.[0];
      const sourceName = typeof source === 'string' ? source : source?._ || null;
      const sourceUrl = typeof source === 'object' ? safeUrl(source.$?.url) : null;
      const enclosureUrl = safeUrl(item.enclosure?.url);
      const mediaGroups = item.rawMediaGroups || [];
      const thumbnails = [
        ...(item.rawThumbnails || []),
        ...mediaGroups.flatMap(
          (group: { 'media:thumbnail'?: unknown[] }) => group['media:thumbnail'] || [],
        ),
      ];
      const media = [
        ...(item.rawMedia || []),
        ...mediaGroups.flatMap(
          (group: { 'media:content'?: unknown[] }) => group['media:content'] || [],
        ),
      ];
      const mediaImage = (
        entry: { $?: { url?: string; medium?: string; type?: string } },
        thumbnail = false,
      ) => {
        const attrs = entry?.$;
        if (
          !attrs ||
          (!thumbnail &&
            attrs.medium !== 'image' &&
            !attrs.type?.toLowerCase().startsWith('image/'))
        )
          return null;
        return articleImageUrl(attrs.url, link || parsed.link || url);
      };
      const image =
        thumbnails
          .map((entry: { $?: { url?: string } }) => mediaImage(entry, true))
          .find(Boolean) ||
        media
          .map((entry: { $?: { url?: string; medium?: string; type?: string } }) =>
            mediaImage(entry),
          )
          .find(Boolean) ||
        (item.enclosure?.type?.toLowerCase().startsWith('image/') ? enclosureUrl : null) ||
        imageFromArticleHtml(contentHtml, link || parsed.link || url);
      const enclosureLength = Number(item.enclosure?.length);
      const enclosureType =
        typeof item.enclosure?.type === 'string' && /^[\w.+-]+\/[\w.+-]+$/.test(item.enclosure.type)
          ? item.enclosure.type.toLowerCase()
          : null;
      const date = item.isoDate || item.pubDate;
      const parsedDate = date ? new Date(date) : null;
      const feedPublisherDate =
        parsedDate && !isNaN(parsedDate.getTime()) ? parsedDate.toISOString() : null;
      const publisherDate = feedPublisherDate || dateFromDatedBlogUrl(link);
      return {
        external_id: createHash('sha256').update(identity).digest('hex'),
        title: plain(item.title) || 'Untitled article',
        url: link,
        content,
        content_html: contentHtml,
        excerpt: plain(item.contentSnippet || item.summary || content).slice(0, 300),
        image_url: image || null,
        published_at: publisherDate || new Date().toISOString(),
        publisher_published_at: publisherDate,
        author: typeof entry.author === 'string' ? plain(entry.author) : null,
        categories: JSON.stringify(categories),
        comments_url: safeUrl(entry.comments),
        source_name: sourceName,
        source_url: sourceUrl,
        enclosure_url: enclosureUrl,
        enclosure_type: enclosureType,
        enclosure_length:
          enclosureUrl &&
          item.enclosure?.length !== undefined &&
          Number.isSafeInteger(enclosureLength) &&
          enclosureLength >= 0
            ? enclosureLength
            : null,
      };
    }),
  };
}
