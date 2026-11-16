import { NextResponse } from 'next/server';
import { getAuth } from '@/lib/infrastructure/auth/server';
export async function POST(request: Request) {
  const result = await getAuth().api.signOut({ headers: request.headers, asResponse: true });
  if (!result.ok) return new NextResponse('Unable to sign out.', { status: 500 });
  const response = NextResponse.redirect(new URL('/', request.url), 303);
  for (const cookie of result.headers.getSetCookie()) response.headers.append('set-cookie', cookie);
  return response;
}
