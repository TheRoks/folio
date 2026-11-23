import { NextResponse, type NextRequest } from 'next/server';
import { localMode } from '@/lib/infrastructure/auth/server';
import { localRequestAllowed } from '@/lib/infrastructure/http/local-origin';
import { negotiateRepresentation } from './lib/agent/content-negotiation';
import { getHomepageMarkdown } from './lib/marketing/site-copy';

function addVary(headers: Headers, field: string) {
  const current = headers.get('vary');
  if (current === '*') return;
  const fields = (current ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  if (!fields.some((value) => value.toLowerCase() === field.toLowerCase())) fields.push(field);
  headers.set('Vary', fields.join(', '));
}

export function proxy(request: NextRequest) {
  if (
    localMode() &&
    !localRequestAllowed(
      process.env['BETTER_AUTH_URL'] || 'http://127.0.0.1:3000',
      request.headers.get('host'),
      request.headers.get('origin'),
    )
  ) {
    return NextResponse.json(
      { error: 'Invalid origin. Open the reader using the address configured in BETTER_AUTH_URL.' },
      { status: 403 },
    );
  }

  if (request.nextUrl.pathname !== '/') return NextResponse.next();

  const responseHeaders = new Headers();
  addVary(responseHeaders, 'Accept');

  const accept = request.headers.get('accept');
  const isNextNavigation =
    request.headers.get('rsc') === '1' || accept?.toLowerCase().includes('text/x-component');
  if (isNextNavigation) return NextResponse.next({ headers: responseHeaders });

  const representation = negotiateRepresentation(accept);
  if (representation === 'not-acceptable') {
    return new Response('Folio does not provide a representation matching this Accept header.\n', {
      status: 406,
      headers: {
        ...Object.fromEntries(responseHeaders),
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  if (representation === 'markdown') {
    return new Response(getHomepageMarkdown(), {
      headers: {
        ...Object.fromEntries(responseHeaders),
        'Content-Type': 'text/markdown; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  return NextResponse.next({ headers: responseHeaders });
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|api/auth).*)'] };
