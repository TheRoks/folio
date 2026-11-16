import { createHash } from 'node:crypto';
import { articleImageUrl, imageFromArticleHtml } from './article-image.ts';
import { decodeHtmlEntities } from '../content/html-entities.ts';
import type { PublisherFeed } from '../../contracts/publisher-feed';

const plain = (s?: string) =>
  decodeHtmlEntities(
    (s || '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  );

type JsonObject = Record<string, unknown>;

function isJsonObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizedText(value: unknown): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function plainTextAsHtml(value: string): string {
  return value
    .split(/\r?\n(?:\r?\n)+/)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\r?\n/g, '<br>')}</p>`)
    .join('\n');
}

function jsonFeedAuthors(value: unknown): string[] {
  const authors = Array.isArray(value) ? value : value === undefined ? [] : [value];
  return authors
    .map((author) => {
      if (typeof author === 'string') return normalizedText(author);
      return isJsonObject(author) ? normalizedText(author['name']) : '';
    })
    .filter(Boolean);
}

function parsedDate(value: unknown): string | null {
  if (typeof value !== 'string' || !value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Parses JSON Feed 1.0 and 1.1 into the same publisher contract as RSS and Atom. */
export function parseJsonFeed(json: string, url: string): PublisherFeed {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('This URL did not return a valid JSON Feed.');
  }

  if (
    !isJsonObject(parsed) ||
    typeof parsed['version'] !== 'string' ||
    !/^https?:\/\/jsonfeed\.org\/version\/1(?:\.1)?\/?$/i.test(parsed['version']) ||
    !Array.isArray(parsed['items'])
  )
    throw new Error('This URL did not return a valid JSON Feed.');

  const feedAuthors = jsonFeedAuthors(parsed['authors'] ?? parsed['author']);
  const feedUrl = articleImageUrl(parsed['home_page_url'], url) || url;
  const items = parsed['items'].slice(0, 500).flatMap((value) => {
    if (!isJsonObject(value)) return [];

    const rawId = value['id'];
    const identity =
      typeof rawId === 'string' && rawId.trim()
        ? rawId
        : typeof rawId === 'number' && Number.isFinite(rawId)
          ? String(rawId)
          : null;
    if (!identity) return [];

    const link =
      articleImageUrl(value['url'], feedUrl) || articleImageUrl(value['external_url'], feedUrl);
    const contentHtml =
      typeof value['content_html'] === 'string'
        ? value['content_html']
        : typeof value['content_text'] === 'string'
          ? plainTextAsHtml(value['content_text'])
          : typeof value['summary'] === 'string'
            ? plainTextAsHtml(value['summary'])
            : '';
    const content =
      typeof value['content_text'] === 'string' && typeof value['content_html'] !== 'string'
        ? normalizedText(value['content_text'])
        : plain(contentHtml);
    const summary = normalizedText(value['summary']) || content;
    const title = normalizedText(value['title']) || summary.slice(0, 160) || 'Untitled article';
    const categories = Array.isArray(value['tags'])
      ? value['tags']
          .map((tag) => normalizedText(tag))
          .filter(Boolean)
          .map((name) => ({ name, domain: null }))
      : [];
    const authors = jsonFeedAuthors(value['authors'] ?? value['author']);
    const hasItemAuthors = value['authors'] !== undefined || value['author'] !== undefined;
    const author = [...new Set(hasItemAuthors ? authors : feedAuthors)].join(', ') || null;
    const attachments = Array.isArray(value['attachments'])
      ? value['attachments'].filter(isJsonObject)
      : [];
    const enclosure = attachments.find((attachment) => articleImageUrl(attachment['url'], feedUrl));
    const enclosureUrl = articleImageUrl(enclosure?.['url'], feedUrl);
    const enclosureType =
      typeof enclosure?.['mime_type'] === 'string' &&
      /^[\w.+-]+\/[\w.+-]+$/.test(enclosure['mime_type'])
        ? enclosure['mime_type'].toLowerCase()
        : null;
    const baseUrl = link || feedUrl;
    const attachmentImage = attachments
      .filter(
        (attachment) =>
          typeof attachment['mime_type'] === 'string' &&
          attachment['mime_type'].toLowerCase().startsWith('image/'),
      )
      .map((attachment) => articleImageUrl(attachment['url'], baseUrl))
      .find(Boolean);
    const image =
      articleImageUrl(value['image'], baseUrl) ||
      articleImageUrl(value['banner_image'], baseUrl) ||
      attachmentImage ||
      imageFromArticleHtml(contentHtml, baseUrl);
    const publishedAt = parsedDate(value['date_published']);
    const modifiedAt = parsedDate(value['date_modified']);
    const enclosureLength = enclosure?.['size_in_bytes'];

    return [
      {
        external_id: createHash('sha256').update(identity).digest('hex'),
        title,
        url: link,
        content,
        content_html: contentHtml,
        excerpt: summary.slice(0, 300),
        image_url: image || null,
        published_at: publishedAt || modifiedAt || new Date().toISOString(),
        publisher_published_at: publishedAt,
        author,
        categories: JSON.stringify(categories),
        comments_url: null,
        source_name: null,
        source_url: null,
        enclosure_url: enclosureUrl,
        enclosure_type: enclosureType,
        enclosure_length:
          enclosureUrl &&
          typeof enclosureLength === 'number' &&
          Number.isSafeInteger(enclosureLength) &&
          enclosureLength >= 0
            ? enclosureLength
            : null,
      },
    ];
  });

  return {
    title: normalizedText(parsed['title']) || new URL(url).hostname,
    site_url: articleImageUrl(parsed['home_page_url'], url),
    description: normalizedText(parsed['description']),
    channel_metadata: JSON.stringify({
      language: typeof parsed['language'] === 'string' ? parsed['language'] : null,
      copyright: null,
      image: articleImageUrl(parsed['icon'], feedUrl),
      favicon: articleImageUrl(parsed['favicon'], feedUrl),
      ttl: null,
      skipHours: null,
      skipDays: null,
    }),
    truncated: parsed['items'].length > 500,
    items,
  };
}
