import { NextResponse } from 'next/server';
import { userDatabase } from '@/lib/infrastructure/auth/user-database';
import { fetchArticleImage } from '@/lib/infrastructure/publisher-feeds';
export async function GET(request: Request) {
  try {
    if (!(await userDatabase())) return new Response(null, { status: 401 });
    const url = new URL(request.url).searchParams.get('url');
    if (!url || url.length > 2048) return new Response(null, { status: 400 });
    const image = await fetchArticleImage(url);
    return new Response(new Uint8Array(image.body), {
      headers: {
        'Content-Type': image.type,
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    });
  } catch {
    return NextResponse.json({ error: 'Image unavailable.' }, { status: 400 });
  }
}
