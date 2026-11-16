import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeArticleHtml } from '../lib/infrastructure/content/rich-content.ts';

const base = 'https://publisher.example/articles/story';
test('preserves useful article structure and resolves relative links and images', () => {
  const value = sanitizeArticleHtml(
    '<h2>News</h2><p>Hello <strong>world</strong> <a href="../more">Read</a></p><ul><li>One</li></ul><pre><code>const x = 1 &lt; 2;</code></pre><img src="/photo.png" alt="View">',
    base,
  );
  assert.match(value, /<h2>News<\/h2>/);
  assert.match(value, /<strong>world<\/strong>/);
  assert.match(value, /href="https:\/\/publisher\.example\/more"/);
  assert.match(value, /rel="noopener noreferrer"/);
  assert.match(value, /<ul><li>One<\/li><\/ul>/);
  assert.match(value, /<pre><code>const x = 1 &lt; 2;<\/code><\/pre>/);
  assert.match(
    value,
    /src="\/api\/article-image\?url=https%3A%2F%2Fpublisher\.example%2Fphoto\.png"/,
  );
});
test('removes scripts, active content, unsafe links and dangerous image attributes', () => {
  const value = sanitizeArticleHtml(
    '<script>alert(1)</script><style>body{display:none}</style><iframe src="https://evil.example">bad</iframe><svg onload="alert(1)"><script>bad</script></svg><p onclick="alert(1)">Safe <a href="javascript:alert(1)">link</a></p><img src="data:image/svg+xml,foo" onerror="alert(1)">',
    base,
  );
  assert.doesNotMatch(
    value,
    /<script|<style|<iframe|<svg|onload|onclick|onerror|javascript:|data:image|alert\(1\)/i,
  );
  assert.match(value, /Safe/);
});
test('drops credentialed URLs and limits image embeds', () => {
  const value = sanitizeArticleHtml(
    '<a href="https://user:password@example.com/">Bad</a>' +
      '<img src="https://example.com/a.png">'.repeat(45),
    base,
  );
  assert.doesNotMatch(value, /user:password/);
  assert.equal((value.match(/<img\b/g) || []).length, 40);
});
