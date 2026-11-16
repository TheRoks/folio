import test from 'node:test';
import assert from 'node:assert/strict';
import { parseOpml, exportOpml } from '../lib/infrastructure/opml/index.ts';

test('imports Feedly-style categories, nested categories and existing duplicate URLs', () => {
  const parsed = parseOpml(`<?xml version="1.0"?><opml version="2.0"><body>
    <outline text="Technology"><outline text="Blogs"><outline text="Tom &amp; Jerry" type="rss" xmlUrl="https://example.com/rss" htmlUrl="https://example.com/"/></outline></outline>
    <outline text="Repeated" xmlUrl="https://example.com/rss#fragment"/>
    <outline text="Independent" xmlUrl="https://other.example/feed"/>
  </body></opml>`);
  assert.equal(parsed.feeds.length, 2);
  assert.equal(parsed.duplicates, 1);
  assert.equal(parsed.feeds[0].folder, 'Blogs');
  assert.equal(parsed.feeds[0].title, 'Tom & Jerry');
  assert.equal(parsed.feeds[1].folder, null);
});

test('rejects unsupported XML and invalid, credentialed, or local feed URLs', () => {
  assert.throws(
    () => parseOpml('<!DOCTYPE opml [<!ENTITY x "oops">]><opml><body/></opml>'),
    /document type/,
  );
  assert.throws(() => parseOpml('<opml><body><outline></body></opml>'), /well-formed/);
  assert.throws(() => parseOpml('<rss><body/></rss>'), /not a valid OPML/);
  const result = parseOpml(
    '<opml><body><outline xmlUrl="http://127.0.0.1/x"/><outline xmlUrl="file:///secret"/><outline xmlUrl="https://user:password@example.com/feed"/><outline type="rss" text="Missing"/></body></opml>',
  );
  assert.equal(result.invalid, 4);
  assert.equal(result.feeds.length, 0);
});

test('exports escaped attributes and round-trips source and folder information', () => {
  const xml = exportOpml(
    [
      {
        title: 'A & "B"',
        url: 'https://example.com/feed?a=1&b=2',
        site_url: 'https://example.com/',
        folder_id: '1',
      },
      { title: 'Independent', url: 'https://other.example/feed', site_url: null, folder_id: null },
    ],
    [{ id: '1', name: 'News & science' }],
  );
  assert.match(xml, /&amp;/);
  assert.match(xml, /&quot;/);
  const result = parseOpml(xml);
  assert.equal(result.feeds.length, 2);
  assert.deepEqual(
    result.feeds.map((f) => [f.title, f.folder]),
    [
      ['Independent', null],
      ['A & "B"', 'News & science'],
    ],
  );
  assert.equal(result.feeds[1].url, 'https://example.com/feed?a=1&b=2');
});

test('caps input size and folder depth', () => {
  assert.throws(() => parseOpml('x'.repeat(2 * 1024 * 1024 + 1)), /2 MB/);
  assert.throws(
    () =>
      parseOpml(
        '<opml><body>' +
          '<outline text="a">'.repeat(41) +
          '</outline>'.repeat(41) +
          '</body></opml>',
      ),
    /nested too deeply/,
  );
});
