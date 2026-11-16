import { NextResponse } from 'next/server';
import { userDatabase } from '@/lib/infrastructure/auth/user-database';
import { parseOpml } from '@/lib/infrastructure/opml';
import { readOpmlBody } from '../opml-request';
import { importSubscriptions } from '@/lib/application/import-subscriptions';
import { createPostgresSubscriptionImportStore } from '@/lib/infrastructure/postgres/stores/subscription-import-store';

export async function POST(request: Request) {
  const context = await userDatabase();
  if (!context) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  try {
    const document = parseOpml(await readOpmlBody(request));
    const result = await importSubscriptions(
      document,
      createPostgresSubscriptionImportStore(context.user.id),
    );
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not import subscriptions.' },
      { status: 400 },
    );
  }
}
