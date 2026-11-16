import 'server-only';
import { headers } from 'next/headers';
import { postgresDatabase } from '@/lib/infrastructure/postgres/database';
import { configured, getAuth } from '@/lib/infrastructure/auth/server';

export async function userDatabase() {
  if (!configured()) return null;
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  return { db: postgresDatabase(session.user.id), user: session.user };
}
