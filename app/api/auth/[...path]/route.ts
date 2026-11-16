import { getAuth } from '@/lib/infrastructure/auth/server';
import { toNextJsHandler } from 'better-auth/next-js';
import { NextResponse } from 'next/server';

function handler(method: 'GET' | 'POST') {
  return async (request: Request) => {
    try {
      return await toNextJsHandler(getAuth())[method](request);
    } catch {
      return NextResponse.json({ error: 'Authentication is unavailable.' }, { status: 503 });
    }
  };
}
export const GET = handler('GET');
export const POST = handler('POST');
