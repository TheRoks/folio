import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { EventEmitter } from 'node:events';
import vm from 'node:vm';
import ts from 'typescript';
const require = createRequire(import.meta.url);
function load(path, deps = {}) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  const holder = { exports: {} };
  vm.runInThisContext(`(function(require,module,exports){${compiled}\n})`)(
    (name) => (name in deps ? deps[name] : require(name)),
    holder,
    holder.exports,
  );
  return holder.exports;
}
let calls = 0;
const dns = {
  lookup: async (hostname) => [
    { address: hostname === 'private.example' ? '127.0.0.1' : '93.184.216.34', family: 4 },
  ],
};
const get = (url, _options, callback) => {
  calls++;
  const request = new EventEmitter();
  request.destroy = (error) => request.emit('error', error);
  queueMicrotask(() => {
    const response = new EventEmitter();
    response.resume = () => {};
    response.statusCode = url.pathname === '/redirect' ? 302 : 200;
    response.headers =
      url.pathname === '/redirect'
        ? { location: 'http://private.example/secret' }
        : {
            'content-type':
              url.pathname === '/bad-image'
                ? 'image/svg+xml'
                : url.pathname === '/image'
                  ? 'image/png'
                  : 'application/rss+xml',
          };
    callback(response);
    if (response.statusCode === 200 && url.pathname !== '/bad-image') {
      const body =
        url.pathname === '/json-feed'
          ? JSON.stringify({ version: 'https://jsonfeed.org/version/1.1', items: [] })
          : url.pathname === '/large-feed'
            ? `<rss version="2.0"><channel><title>Large</title><item><title>Story</title><description>${'x'.repeat(2 * 1024 * 1024)}</description></item></channel></rss>`
            : url.pathname === '/too-large-feed'
              ? 'x'.repeat(10 * 1024 * 1024 + 1)
              : url.pathname === '/image'
                ? 'image-bytes'
                : '<rss version="2.0"><channel><title>Feed</title><item><title>Article</title><guid>1</guid><description><![CDATA[<p>Hello <strong>world</strong></p>]]></description></item></channel></rss>';
      response.emit('data', Buffer.from(body));
      response.emit('end');
    }
    request.emit('close');
  });
  return request;
};
const parser = load('../lib/infrastructure/publisher-feeds/rss-atom-parser.ts', {
  './article-image.ts': require('../lib/infrastructure/publisher-feeds/article-image.ts'),
  '../content/html-entities.ts': require('../lib/infrastructure/content/html-entities.ts'),
  'rss-parser': require('rss-parser'),
});
const jsonParser = load('../lib/infrastructure/publisher-feeds/json-feed-parser.ts', {
  './article-image.ts': require('../lib/infrastructure/publisher-feeds/article-image.ts'),
  '../content/html-entities.ts': require('../lib/infrastructure/content/html-entities.ts'),
  '../../contracts/publisher-feed': require('../lib/contracts/publisher-feed.ts'),
  'node:crypto': require('node:crypto'),
});
const transport = load('../lib/infrastructure/publisher-feeds/feed-transport.ts', {
  'node:dns/promises': dns,
  'node:http': { get },
  'node:https': { get },
  'ipaddr.js': require('ipaddr.js'),
});
const holder = {
  exports: load('../lib/infrastructure/publisher-feeds/index.ts', {
    './rss-atom-parser.ts': parser,
    './json-feed-parser.ts': jsonParser,
    './feed-transport.ts': transport,
  }),
};

test('feed import retains the original HTML and a plain-text body', async () => {
  const feed = await holder.exports.fetchFeed('https://public.example/feed');
  assert.equal(feed.items[0].content_html, '<p>Hello <strong>world</strong></p>');
  assert.equal(feed.items[0].content, 'Hello world');
});
test('image proxy permits supported public images and rejects SVG and private redirects', async () => {
  const image = await holder.exports.fetchArticleImage('https://public.example/image');
  assert.equal(image.type, 'image/png');
  await assert.rejects(
    holder.exports.fetchArticleImage('https://public.example/bad-image'),
    /Unsupported image type/,
  );
  calls = 0;
  await assert.rejects(
    holder.exports.fetchArticleImage('https://public.example/redirect'),
    /not publicly accessible/,
  );
  assert.equal(calls, 1);
});

test('accepts empty feeds and assigns distinct stable identities to description-only items', async () => {
  const empty = await holder.exports.parseFeed(
    '<rss version="2.0"><channel><title>Empty</title></channel></rss>',
    'https://public.example/feed',
  );
  assert.equal(empty.items.length, 0);
  const xml =
    '<rss version="2.0"><channel><title>Feed</title><item><description>First</description></item><item><description>Second</description></item></channel></rss>';
  const one = await holder.exports.parseFeed(xml, 'https://public.example/feed');
  const two = await holder.exports.parseFeed(xml, 'https://public.example/feed');
  assert.notEqual(one.items[0].external_id, one.items[1].external_id);
  assert.deepEqual(
    one.items.map((i) => i.external_id),
    two.items.map((i) => i.external_id),
  );
  assert.equal(one.items[0].publisher_published_at, null);
});
test('honors GUID permalink attributes without treating opaque identifiers as links', async () => {
  const xml =
    '<rss version="2.0"><channel><title>Feed</title><item><guid>https://example.com/one</guid><title>One</title></item><item><guid isPermaLink="false">https://example.com/two</guid><title>Two</title></item><item><guid>opaque</guid><title>Three</title></item></channel></rss>';
  const feed = await holder.exports.parseFeed(xml, 'https://public.example/feed');
  assert.equal(feed.items[0].url, 'https://example.com/one');
  assert.equal(feed.items[1].url, null);
  assert.equal(feed.items[2].url, null);
});
test('decodes declared XML encodings and rejects malformed bytes', () => {
  const xml = '<?xml version="1.0" encoding="ISO-8859-1"?><rss>café</rss>';
  assert.equal(holder.exports.decodeFeed(Buffer.from(xml, 'latin1')), xml);
  const utf16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('<rss>ok</rss>', 'utf16le')]);
  assert.equal(holder.exports.decodeFeed(utf16), '<rss>ok</rss>');
  assert.throws(
    () => holder.exports.decodeFeed(Buffer.from([0xff]), 'text/xml; charset=utf-8'),
    /encoding/,
  );
});

test('preserves RSS metadata, taxonomy, attribution and safe media enclosures', async () => {
  const xml = `<rss version="2.0"><channel><title>Feed</title><language>nl</language><copyright>Copyright 2026</copyright><ttl>60</ttl><item><title>Audio story</title><guid>https://example.com/item</guid><pubDate>Sat, 07 Sep 2002 00:00:01 GMT</pubDate><author>writer@example.com (Writer)</author><category domain="https://example.com/taxonomy">News</category><category>Culture</category><comments>https://example.com/comments</comments><source url="https://example.com/rss">Original source</source><enclosure url="https://example.com/episode.mp3" type="audio/mpeg" length="1024"/></item></channel></rss>`;
  const feed = await holder.exports.parseFeed(xml, 'https://public.example/feed');
  const article = feed.items[0];
  assert.equal(JSON.parse(feed.channel_metadata).language, 'nl');
  assert.equal(article.publisher_published_at, '2002-09-07T00:00:01.000Z');
  assert.equal(article.author, 'writer@example.com (Writer)');
  assert.deepEqual(JSON.parse(article.categories), [
    { name: 'News', domain: 'https://example.com/taxonomy' },
    { name: 'Culture', domain: null },
  ]);
  assert.equal(article.comments_url, 'https://example.com/comments');
  assert.equal(article.source_name, 'Original source');
  assert.equal(article.source_url, 'https://example.com/rss');
  assert.equal(article.enclosure_url, 'https://example.com/episode.mp3');
  assert.equal(article.enclosure_type, 'audio/mpeg');
  assert.equal(article.enclosure_length, 1024);
});

test('accepts a valid feed larger than the former 2 MiB limit', async () => {
  const feed = await holder.exports.fetchFeed('https://public.example/large-feed');
  assert.equal(feed.title, 'Large');
  assert.equal(feed.items[0].title, 'Story');
});
test('stops oversized downloads and explains that existing articles remain available', async () => {
  await assert.rejects(
    holder.exports.fetchFeed('https://public.example/too-large-feed'),
    /larger than 10 MiB.*existing articles are still available/,
  );
});

test('parses JSON Feed instead of rejecting it as unsupported', async () => {
  const feed = await holder.exports.fetchFeed('https://public.example/json-feed');
  assert.equal(feed.title, 'public.example');
  assert.equal(feed.items.length, 0);
});

test('finds media thumbnails, image enclosures, and images in article HTML', async () => {
  const xml = `<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/"><channel><title>Feed</title><link>https://example.com/</link>
 <item><title>Media</title><media:thumbnail url="https://images.example.com/thumb.jpg"/><description><![CDATA[<img src="https://images.example.com/body.jpg">]]></description></item>
 <item><title>Content</title><media:group><media:content medium="image" url="https://images.example.com/media.png"/></media:group></item>
 <item><title>HTML</title><link>https://example.com/posts/one</link><description><![CDATA[<img width="1" height="1" src="https://example.com/tracker.gif"><img src="../photo.jpg">]]></description></item>
 </channel></rss>`;
  const feed = await holder.exports.parseFeed(xml, 'https://example.com/feed');
  assert.deepEqual(
    feed.items.map((item) => item.image_url),
    [
      'https://images.example.com/thumb.jpg',
      'https://images.example.com/media.png',
      'https://example.com/photo.jpg',
    ],
  );
});
test('ignores unsafe and tracking-sized images when extracting from stored article HTML', () => {
  const {
    imageFromArticleHtml,
  } = require('../lib/infrastructure/publisher-feeds/article-image.ts');
  assert.equal(
    imageFromArticleHtml(
      '<script><img src="https://example.com/wrong.jpg"></script><img src="javascript:alert(1)"><img width="1" src="https://example.com/pixel"><img data-src="/photo.jpg">',
      'https://example.com/story',
    ),
    'https://example.com/photo.jpg',
  );
  assert.equal(
    imageFromArticleHtml('<img src="https://user:pass@example.com/img">', 'https://example.com/'),
    null,
  );
});
