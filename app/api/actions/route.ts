import { NextResponse } from 'next/server';
import { userDatabase } from '@/lib/infrastructure/auth/user-database';
import { createPostgresReaderActionStore } from '@/lib/infrastructure/postgres/stores/reader-action-store';
import { parseReaderAction, performReaderAction } from '@/lib/application/reader-actions';

export async function POST(request: Request) {
  try {
    const context = await userDatabase();
    if (!context) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
    const action = parseReaderAction(await request.json());
    const store = createPostgresReaderActionStore(context.db, context.user.id);
    await performReaderAction(action, store);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not save your changes.' },
      { status: 400 },
    );
  }
}
