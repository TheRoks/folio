import { NextResponse } from 'next/server';
import { userDatabase } from '@/lib/infrastructure/auth/user-database';
import { exportOpml } from '@/lib/infrastructure/opml';

export async function GET() {
  try {
    const context = await userDatabase();
    if (!context) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
    const [feeds, folders] = await Promise.all([
      context.db.from('feeds').select('url,title,custom_title,site_url,folder_id').order('title'),
      context.db.from('folders').select('id,name').order('name'),
    ]);
    if (feeds.error) throw feeds.error;
    if (folders.error) throw folders.error;
    const feedRows = feeds.data as {
      url: string;
      title: string;
      custom_title: string | null;
      site_url: string | null;
      folder_id: string | null;
    }[];
    const xml = exportOpml(
      feedRows
        .map((feed) => ({ ...feed, title: feed.custom_title || feed.title }))
        .sort((left, right) => left.title.localeCompare(right.title)),
      folders.data as { id: string; name: string }[],
    );
    return new Response(xml, {
      headers: {
        'Content-Type': 'text/x-opml; charset=utf-8',
        'Content-Disposition': 'attachment; filename="folio-subscriptions.opml"',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Could not export subscriptions.' }, { status: 500 });
  }
}
