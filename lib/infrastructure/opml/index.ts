import sax from 'sax';
import ipaddr from 'ipaddr.js';
import { normalizeSubscriptionUrl } from '../../domain/subscription.ts';
import type { OpmlDocument, OpmlFeed } from '../../contracts/opml';

export type { OpmlDocument, OpmlFeed } from '../../contracts/opml';

export const MAX_OPML_BYTES = 2 * 1024 * 1024;
const MAX_OUTLINES = 5000;
const MAX_FEEDS = 1000;
const MAX_DEPTH = 40;
type StackItem = { name: string; folder: string | null };
function safeUrl(value: string, feed = false): string | null {
  try {
    if (value.length > 2048) return null;
    const url = new URL(value.trim());
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    const host = url.hostname
      .toLowerCase()
      .replace(/^\[|\]$/g, '')
      .replace(/\.$/, '');
    if (feed && (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')))
      return null;
    if (feed && ipaddr.isValid(host)) {
      let ip = ipaddr.parse(host);
      if (ip.kind() === 'ipv6' && (ip as ipaddr.IPv6).isIPv4MappedAddress())
        ip = (ip as ipaddr.IPv6).toIPv4Address();
      if (ip.range() !== 'unicast') return null;
    }
    return feed ? normalizeSubscriptionUrl(url.href) : url.href;
  } catch {
    return null;
  }
}
function text(value: string | undefined) {
  return (value || '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
export function parseOpml(xml: string): OpmlDocument {
  if (Buffer.byteLength(xml, 'utf8') > MAX_OPML_BYTES)
    throw new Error('OPML files must be 2 MB or smaller.');
  const parser = sax.parser(true, { trim: false, normalize: false, xmlns: false });
  const stack: StackItem[] = [];
  const feeds: OpmlFeed[] = [];
  const seen = new Set<string>();
  let root = false,
    body = false,
    outlines = 0,
    invalid = 0,
    duplicates = 0;
  parser.ondoctype = () => {
    throw new Error('OPML files containing a document type declaration are not supported.');
  };
  parser.onopentag = (tag) => {
    const name = tag.name.toLowerCase();
    if (stack.length >= MAX_DEPTH) throw new Error('The OPML file is nested too deeply.');
    if (!stack.length) {
      if (root || name !== 'opml') throw new Error('This is not a valid OPML file.');
      root = true;
    }
    if (stack.length === 1 && name === 'body') {
      if (body) throw new Error('This OPML file has more than one body.');
      body = true;
    }
    let folder = stack.at(-1)?.folder ?? null;
    const inBody = stack[0]?.name === 'opml' && stack[1]?.name === 'body';
    if (name === 'outline' && inBody) {
      if (++outlines > MAX_OUTLINES) throw new Error('The OPML file contains too many outlines.');
      const attrs = Object.fromEntries(
        Object.entries(tag.attributes).map(([k, v]) => [k.toLowerCase(), v]),
      );
      const hasUrl = Object.prototype.hasOwnProperty.call(attrs, 'xmlurl');
      if (hasUrl || ['rss', 'atom'].includes((attrs['type'] || '').toLowerCase())) {
        const url = safeUrl(attrs['xmlurl'] || '', true);
        if (!url || (folder && folder.length > 100)) invalid++;
        else if (seen.has(url)) duplicates++;
        else {
          seen.add(url);
          if (feeds.length >= MAX_FEEDS)
            throw new Error('The OPML file contains more than 1,000 unique feeds.');
          feeds.push({
            url,
            title: (text(attrs['title']) || text(attrs['text']) || new URL(url).hostname).slice(
              0,
              500,
            ),
            siteUrl: safeUrl(attrs['htmlurl'] || ''),
            folder,
          });
        }
      } else {
        const label = text(attrs['title']) || text(attrs['text']);
        if (label) folder = label;
      }
    }
    stack.push({ name, folder });
  };
  parser.onclosetag = () => {
    stack.pop();
  };
  try {
    parser.write(xml).close();
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.startsWith('OPML') ||
        error.message.startsWith('The OPML') ||
        error.message.startsWith('This '))
    )
      throw error;
    throw new Error('The file is not well-formed OPML.');
  }
  if (!root || !body) throw new Error('This OPML file has no body.');
  return { feeds, invalid, duplicates };
}
const escapeXml = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
type ExportFeed = { url: string; title: string; site_url: string | null; folder_id: string | null };
type ExportFolder = { id: string; name: string };
export function exportOpml(feeds: ExportFeed[], folders: ExportFolder[]): string {
  const item = (f: ExportFeed, indent: string) =>
    `${indent}<outline type="rss" text="${escapeXml(f.title)}" title="${escapeXml(f.title)}" xmlUrl="${escapeXml(f.url)}"${f.site_url ? ` htmlUrl="${escapeXml(f.site_url)}"` : ''} />`;
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<opml version="2.0">',
    '  <head><title>Folio subscriptions</title></head>',
    '  <body>',
  ];
  const known = new Set(folders.map((f) => f.id));
  for (const feed of feeds.filter((f) => !f.folder_id || !known.has(f.folder_id)))
    lines.push(item(feed, '    '));
  for (const folder of folders) {
    const items = feeds.filter((f) => f.folder_id === folder.id);
    if (!items.length) continue;
    lines.push(`    <outline text="${escapeXml(folder.name)}" title="${escapeXml(folder.name)}">`);
    lines.push(...items.map((f) => item(f, '      ')));
    lines.push('    </outline>');
  }
  lines.push('  </body>', '</opml>', '');
  return lines.join('\n');
}
