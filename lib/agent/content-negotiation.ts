type AcceptRange = {
  type: string;
  subtype: string;
  quality: number;
  specificity: number;
  position: number;
};

export type Representation = 'html' | 'markdown' | 'not-acceptable';

function qualityValue(value: string) {
  if (!/^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(value)) return null;
  return Number(value);
}

function parseAccept(accept: string): AcceptRange[] {
  const ranges: AcceptRange[] = [];

  for (const [position, value] of accept.split(',').entries()) {
    const [mediaRange, ...parameters] = value.trim().toLowerCase().split(';');
    if (!mediaRange) continue;
    const separator = mediaRange.indexOf('/');
    if (separator < 1 || separator === mediaRange.length - 1) continue;

    const type = mediaRange.slice(0, separator).trim();
    const subtype = mediaRange.slice(separator + 1).trim();
    if (!/^[!#$%&'*+.^_`|~0-9a-z-]+$/.test(type) || !/^[!#$%&'*+.^_`|~0-9a-z*-]+$/.test(subtype))
      continue;
    if (type === '*' && subtype !== '*') continue;

    let quality = 1;
    let qualitySeen = false;
    let valid = true;
    for (const parameter of parameters) {
      const [name, parameterValue, ...extra] = parameter.trim().split('=');
      if (name !== 'q') continue;
      if (qualitySeen || parameterValue === undefined || extra.length) {
        valid = false;
        break;
      }
      const parsedQuality = qualityValue(parameterValue.trim());
      if (parsedQuality === null) {
        valid = false;
        break;
      }
      quality = parsedQuality;
      qualitySeen = true;
    }
    if (!valid) continue;

    ranges.push({
      type,
      subtype,
      quality,
      specificity: type === '*' ? 0 : subtype === '*' ? 1 : 2,
      position,
    });
  }

  return ranges;
}

function qualityFor(representation: 'html' | 'markdown', ranges: AcceptRange[]) {
  const subtype = representation === 'html' ? 'html' : 'markdown';
  const matches = ranges
    .filter(
      (range) =>
        (range.type === 'text' && (range.subtype === subtype || range.subtype === '*')) ||
        (range.type === '*' && range.subtype === '*'),
    )
    .sort(
      (left, right) =>
        right.specificity - left.specificity ||
        right.quality - left.quality ||
        left.position - right.position,
    );

  return matches[0] ?? null;
}

export function negotiateRepresentation(accept: string | null): Representation {
  if (!accept?.trim()) return 'html';

  const ranges = parseAccept(accept);
  const html = qualityFor('html', ranges);
  const markdown = qualityFor('markdown', ranges);
  if ((!html || html.quality === 0) && (!markdown || markdown.quality === 0))
    return 'not-acceptable';
  if (!markdown || markdown.quality === 0) return 'html';
  if (!html || html.quality === 0) return 'markdown';

  if (markdown.quality > html.quality) return 'markdown';
  if (html.quality > markdown.quality) return 'html';
  if (markdown.specificity > html.specificity) return 'markdown';
  if (html.specificity > markdown.specificity) return 'html';
  return markdown.position < html.position ? 'markdown' : 'html';
}

function missingMarkdown(origin: string) {
  return [
    '# Page not found',
    '',
    'The Folio page you requested could not be found.',
    '',
    `- [Folio homepage](${origin}/)`,
    `- [Public sitemap](${origin}/sitemap.xml)`,
    `- [Agent guidance](${origin}/llms.txt)`,
    '',
  ].join('\n');
}

function missingHtml(origin: string) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Page not found | Folio</title>
    <meta name="robots" content="noindex">
  </head>
  <body>
    <main>
      <p>Folio</p>
      <h1>Page not found</h1>
      <p>The page you requested could not be found.</p>
      <p><a href="${origin}/">Return to Folio</a> · <a href="${origin}/sitemap.xml">Browse public pages</a></p>
    </main>
  </body>
</html>`;
}

export function notFoundResponse(request: Request) {
  const representation = negotiateRepresentation(request.headers.get('accept'));
  const headers = new Headers({
    Vary: 'Accept',
    'X-Content-Type-Options': 'nosniff',
  });

  if (representation === 'not-acceptable') {
    headers.set('Content-Type', 'text/plain; charset=utf-8');
    return new Response('Folio does not provide a representation matching this Accept header.\n', {
      status: 406,
      headers,
    });
  }

  const origin = new URL(request.url).origin;
  if (representation === 'markdown') {
    headers.set('Content-Type', 'text/markdown; charset=utf-8');
    return new Response(missingMarkdown(origin), { status: 404, headers });
  }

  headers.set('Content-Type', 'text/html; charset=utf-8');
  return new Response(missingHtml(origin), { status: 404, headers });
}
