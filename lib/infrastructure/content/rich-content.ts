import sanitizeHtml from 'sanitize-html';

// Untrusted publisher HTML is sanitized on the server immediately before it is
// passed to the client. Images are loaded through the authenticated public-URL
// proxy; links and image URLs are resolved against the article or feed URL.
function absoluteHttpUrl(value: string | undefined, baseUrl: string): string | null {
  if (!value || value.length > 2048) return null;
  try {
    const url = new URL(value, baseUrl);
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.href.length > 2048
    )
      return null;
    return url.href;
  } catch {
    return null;
  }
}
export function sanitizeArticleHtml(html: string, baseUrl: string): string {
  let imageCount = 0;
  return sanitizeHtml(html, {
    allowedTags: [
      'p',
      'br',
      'div',
      'span',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'strong',
      'b',
      'em',
      'i',
      'u',
      's',
      'del',
      'blockquote',
      'ul',
      'ol',
      'li',
      'pre',
      'code',
      'a',
      'img',
      'hr',
      'table',
      'thead',
      'tbody',
      'tfoot',
      'tr',
      'th',
      'td',
      'sup',
      'sub',
    ],
    allowedAttributes: {
      a: ['href', 'title', 'target', 'rel'],
      img: ['src', 'alt', 'title', 'loading', 'decoding'],
      th: ['colspan', 'rowspan'],
      td: ['colspan', 'rowspan'],
    },
    allowedSchemes: ['http', 'https'],
    allowProtocolRelative: false,
    disallowedTagsMode: 'discard',
    nonTextTags: [
      'script',
      'style',
      'textarea',
      'option',
      'iframe',
      'object',
      'embed',
      'svg',
      'math',
      'noscript',
      'template',
    ],
    transformTags: {
      a: (_tagName, attributes) => {
        const href = absoluteHttpUrl(attributes['href'], baseUrl);
        const attribs: Record<string, string> = href
          ? { href, title: attributes['title'] || '', target: '_blank', rel: 'noopener noreferrer' }
          : {};
        return { tagName: 'a', attribs };
      },
      img: (_tagName, attributes) => {
        const src = ++imageCount <= 40 ? absoluteHttpUrl(attributes['src'], baseUrl) : null;
        const attribs: Record<string, string> = src
          ? {
              src: `/api/article-image?url=${encodeURIComponent(src)}`,
              alt: attributes['alt'] || '',
              title: attributes['title'] || '',
              loading: 'lazy',
              decoding: 'async',
            }
          : {};
        return { tagName: 'img', attribs };
      },
    },
    exclusiveFilter: (frame) => frame.tag === 'img' && !frame.attribs['src'],
  });
}
