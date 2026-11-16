import { NextResponse } from 'next/server';
import { userDatabase } from '@/lib/infrastructure/auth/user-database';
import { createPostgresFeedIngestionStore } from '@/lib/infrastructure/postgres/stores/feed-ingestion-store';
import { configured } from '@/lib/infrastructure/auth/server';
import { fetchFeed } from '@/lib/infrastructure/publisher-feeds';
import { ingestSubscription } from '@/lib/application/feed-ingestion';

function parseCommand(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new Error('Invalid feed request.');
  const body = input as Record<string, unknown>;
  if (body['feedId']) {
    if (typeof body['feedId'] !== 'string') throw new Error('Source not found.');
    return { type: 'refreshSubscription' as const, subscriptionId: body['feedId'] };
  }
  if (typeof body['url'] !== 'string' || body['url'].length > 2048)
    throw new Error('Enter a valid feed URL.');
  return { type: 'addSubscription' as const, url: body['url'] };
}

export async function POST(request: Request) {
  try {
    if (!configured())
      return NextResponse.json({ error: 'Authentication is not configured.' }, { status: 503 });
    const context = await userDatabase();
    if (!context) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
    const result = await ingestSubscription(parseCommand(await request.json()), {
      store: createPostgresFeedIngestionStore(context.db, context.user.id),
      fetchFeed,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to fetch feed.' },
      { status: 400 },
    );
  }
}
