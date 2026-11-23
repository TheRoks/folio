import { NextResponse, type NextRequest } from 'next/server';
import { localMode } from '@/lib/infrastructure/auth/server';
import { localRequestAllowed } from '@/lib/infrastructure/http/local-origin';
import { negotiateRepresentation } from './lib/agent/content-negotiation';
import { getHomepageMarkdown } from './lib/marketing/site-copy';

const baseSecurityHeaders = {
  'X-Frame-Options': 'SAMEORIGIN',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), geolocation=(), microphone=(), payment=(), usb=()',
};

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

function contentSecurityPolicy(nonce: string) {
  const isDev = process.env.NODE_ENV === 'development';
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://www.google.com",
    "font-src 'self' data:",
    `connect-src 'self'${isDev ? ' ws: wss:' : ''}`,
    "media-src 'self' https:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-src 'none'",
    "frame-ancestors 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
  ];

  return directives.join('; ');
}

function withSecurityHeaders(headers: Headers, csp?: string) {
  for (const [name, value] of Object.entries(baseSecurityHeaders)) {
    headers.set(name, value);
  }
  if (csp) headers.set('Content-Security-Policy', csp);
  return headers;
}

function nextResponse(request: NextRequest, headers: Headers, nonce?: string) {
  const responseHeaders = withSecurityHeaders(new Headers(headers));
  if (!nonce) return NextResponse.next({ headers: responseHeaders });

  const csp = contentSecurityPolicy(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('Content-Security-Policy', csp);
  requestHeaders.set('x-nonce', nonce);
  responseHeaders.set('Content-Security-Policy', csp);

  return NextResponse.next({ request: { headers: requestHeaders }, headers: responseHeaders });
}

function nonceForRequest() {
  return Buffer.from(crypto.randomUUID()).toString('base64');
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
      { status: 403, headers: withSecurityHeaders(new Headers()) },
    );
  }

  const responseHeaders = new Headers();
  const pathname = request.nextUrl.pathname;
  const accept = request.headers.get('accept');
  const isNextNavigation =
    request.headers.get('rsc') === '1' || accept?.toLowerCase().includes('text/x-component');
  const isPrefetch =
    request.headers.has('next-router-prefetch') ||
    request.headers.get('purpose')?.toLowerCase() === 'prefetch';

  if (pathname === '/') addVary(responseHeaders, 'Accept');

  if (pathname.startsWith('/api/') || isNextNavigation || isPrefetch) {
    return nextResponse(request, responseHeaders);
  }

  if (pathname !== '/') return nextResponse(request, responseHeaders, nonceForRequest());

  const representation = negotiateRepresentation(accept);
  if (representation === 'not-acceptable') {
    const headers = withSecurityHeaders(
      new Headers(responseHeaders),
      "default-src 'none'; sandbox",
    );
    headers.set('Content-Type', 'text/plain; charset=utf-8');
    return new Response('Folio does not provide a representation matching this Accept header.\n', {
      status: 406,
      headers,
    });
  }

  if (representation === 'markdown') {
    const headers = withSecurityHeaders(
      new Headers(responseHeaders),
      "default-src 'none'; sandbox",
    );
    headers.set('Content-Type', 'text/markdown; charset=utf-8');
    return new Response(getHomepageMarkdown(), {
      headers,
    });
  }

  return nextResponse(request, responseHeaders, nonceForRequest());
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|api/auth).*)'] };
