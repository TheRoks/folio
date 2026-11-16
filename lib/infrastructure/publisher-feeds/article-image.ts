import sanitizeHtml from 'sanitize-html';

/** Only return bounded HTTP(S) URLs; the image proxy validates the destination at fetch time. */
export function articleImageUrl(value: unknown, base: string): string | null {
  if (typeof value !== 'string' || !value.trim() || value.length > 2048) return null;
  try {
    const url = new URL(value, base);
    return ['http:', 'https:'].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      url.href.length <= 2048
      ? url.href
      : null;
  } catch {
    return null;
  }
}

/** Find the first usable embedded image without running publisher HTML in the browser. */
export function imageFromArticleHtml(html: string | null | undefined, base: string): string | null {
  if (!html) return null;
  let found: string | null = null;
  sanitizeHtml(html, {
    allowedTags: ['img'],
    allowedAttributes: { img: ['src', 'data-src', 'width', 'height'] },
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
      img: (_tag, attrs) => {
        const width = Number(attrs['width']),
          height = Number(attrs['height']);
        if (!found && !(width > 0 && width <= 2) && !(height > 0 && height <= 2))
          found = articleImageUrl(attrs['src'], base) || articleImageUrl(attrs['data-src'], base);
        return { tagName: 'img', attribs: {} };
      },
    },
  });
  return found;
}
