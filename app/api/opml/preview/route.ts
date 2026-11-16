import { NextResponse } from 'next/server';
import { userDatabase } from '@/lib/infrastructure/auth/user-database';
import { parseOpml } from '@/lib/infrastructure/opml';
import { readOpmlBody } from '../opml-request';

export async function POST(request: Request) {
  try {
    const context = await userDatabase();
    if (!context) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
    const document = parseOpml(await readOpmlBody(request));
    const existing = await context.db.from('feeds').select('url');
    if (existing.error) throw existing.error;
    const urls = new Set(
      (existing.data as { url: string }[]).map((f) => {
        try {
          const u = new URL(f.url);
          u.hash = '';
          return u.href;
        } catch {
          return f.url;
        }
      }),
    );
    const items = document.feeds.map((feed) => ({ ...feed, exists: urls.has(feed.url) }));
    return NextResponse.json({
      items,
      invalid: document.invalid,
      duplicates: document.duplicates,
      existing: items.filter((f) => f.exists).length,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not read the OPML file.' },
      { status: 400 },
    );
  }
}
