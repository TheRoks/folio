import { NextResponse } from 'next/server';
import { refreshDueSources } from '@/lib/application/refresh-due-sources';
import { configured } from '@/lib/infrastructure/auth/server';
import { fetchFeed } from '@/lib/infrastructure/publisher-feeds';
import { userDatabase } from '@/lib/infrastructure/auth/user-database';
import { postgresPool } from '@/lib/infrastructure/postgres/database';
import { createPostgresScheduledRefreshStore } from '@/lib/infrastructure/postgres/stores/scheduled-refresh-store';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const headers = { 'Cache-Control': 'private, no-store' };
const failedRefreshes = new Map<string, number>();

export async function POST(request: Request) {
  try {
    if (!configured())
      return NextResponse.json(
        { error: 'Authentication is not configured.' },
        { status: 503, headers },
      );
    const context = await userDatabase();
    if (!context) return NextResponse.json({ error: 'Please sign in.' }, { status: 401, headers });

    const input: unknown = await request.json();
    if (!input || typeof input !== 'object' || Array.isArray(input))
      return NextResponse.json({ error: 'Invalid refresh scope.' }, { status: 400, headers });

    const body = input as Record<string, unknown>;
    const view = body['view'];
    const id = body['id'];
    let scope: { type: 'all' } | { type: 'feed' | 'folder'; id: string };

    if (view === 'today' || view === 'all') {
      scope = { type: 'all' };
    } else if (view === 'feed' || view === 'folder') {
      if (typeof id !== 'string' || !uuid.test(id))
        return NextResponse.json({ error: 'Invalid refresh scope.' }, { status: 400, headers });
      scope = { type: view, id };
    } else if (view === 'saved' || view === 'board') {
      return NextResponse.json({ ok: true, skipped: true, refreshed: 0, failed: 0 }, { headers });
    } else {
      return NextResponse.json({ error: 'Invalid refresh scope.' }, { status: 400, headers });
    }

    const result = await refreshDueSources(
      createPostgresScheduledRefreshStore(postgresPool()),
      context.user.id,
      {
        scope,
        failedAt: failedRefreshes,
        respectPersistedFailures: true,
        fetchSource: fetchFeed,
      },
    );
    return NextResponse.json({ ok: true, ...result }, { headers });
  } catch {
    return NextResponse.json({ error: 'Could not refresh sources.' }, { status: 500, headers });
  }
}
