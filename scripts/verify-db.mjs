import { randomUUID } from 'node:crypto';
import { createPostgresPool } from '../lib/infrastructure/postgres/pool.mjs';
import { loadProjectEnv } from './load-env.mjs';

async function main() {
  loadProjectEnv();
  const pool = createPostgresPool();
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    await client.query('SET LOCAL ROLE authenticated');
    const first = `test-${randomUUID()}`;
    const second = `test-${randomUUID()}`;
    await client.query("SELECT set_config('feeds.user_id', $1, true)", [first]);
    const inserted = await client.query(
      'INSERT INTO public.folders (user_id, name) VALUES ($1, $2) RETURNING id',
      [first, 'Isolation check'],
    );
    const id = inserted.rows[0].id;
    if ((await client.query('SELECT id FROM public.folders WHERE id = $1', [id])).rowCount !== 1)
      throw new Error('Owner cannot read their own folder.');
    await client.query("SELECT set_config('feeds.user_id', $1, true)", [second]);
    if ((await client.query('SELECT id FROM public.folders WHERE id = $1', [id])).rowCount !== 0)
      throw new Error('Another user can read the folder.');
    if (
      (await client.query('UPDATE public.folders SET name = $1 WHERE id = $2', ['Unexpected', id]))
        .rowCount !== 0
    )
      throw new Error('Another user can update the folder.');
    await client.query('ROLLBACK');
    console.log('PostgreSQL connection, migration, and row isolation checks passed.');
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client?.release();
    await pool.end();
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
