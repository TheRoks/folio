import { NextResponse, type NextRequest } from 'next/server';
import { localMode } from '@/lib/infrastructure/auth/server';
import { localRequestAllowed } from '@/lib/infrastructure/http/local-origin';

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
  return NextResponse.next();
}
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|api/auth).*)'] };
