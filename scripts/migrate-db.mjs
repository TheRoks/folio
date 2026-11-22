import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createPostgresPool } from '../lib/infrastructure/postgres/pool.mjs';
import { loadProjectEnv } from './load-env.mjs';

const migrationDirectories = ['db/migrations'];
const migrationLock = [0x46454544, 0x4d494752];

async function lockMigrationTransaction(client) {
  await client.query('SELECT pg_advisory_xact_lock($1, $2)', migrationLock);
}

async function readMigrations() {
  const migrations = [];
  for (const directory of migrationDirectories) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith('.sql')) {
        migrations.push({ name: entry.name.slice(0, -4), path: join(directory, entry.name) });
      }
    }
  }
  return migrations.sort((left, right) => left.name.localeCompare(right.name));
}

async function main() {
  loadProjectEnv();
  const pool = createPostgresPool();
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    await lockMigrationTransaction(client);
    await client.query('CREATE SCHEMA IF NOT EXISTS feeds_local_meta');
    await client.query(
      'CREATE TABLE IF NOT EXISTS feeds_local_meta.migrations (name text PRIMARY KEY)',
    );
    await client.query('CREATE SCHEMA IF NOT EXISTS auth');
    await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
          CREATE ROLE authenticated NOLOGIN;
        END IF;
      END
      $$;
    `);
    await client.query('GRANT authenticated TO CURRENT_USER');
    await client.query(`
      CREATE OR REPLACE FUNCTION auth.user_id() RETURNS text LANGUAGE sql STABLE AS $$
        SELECT NULLIF(current_setting('feeds.user_id', true), '')
      $$;
    `);
    await client.query('GRANT USAGE ON SCHEMA auth TO authenticated');
    await client.query('GRANT EXECUTE ON FUNCTION auth.user_id() TO authenticated');
    await client.query('COMMIT');

    const migrations = await readMigrations();
    if (!migrations.some(({ name }) => name === '20261114000000_initial')) {
      throw new Error(
        'Missing required initial migration: db/migrations/20261114000000_initial.sql',
      );
    }

    for (const migration of migrations) {
      await client.query('BEGIN');
      try {
        await lockMigrationTransaction(client);
        const applied = await client.query(
          'SELECT 1 FROM feeds_local_meta.migrations WHERE name=$1',
          [migration.name],
        );
        if (applied.rowCount) {
          await client.query('COMMIT');
          console.log(`Migration already applied: ${migration.name}`);
          continue;
        }

        const sql = await readFile(migration.path, 'utf8');
        await client.query(sql);
        await client.query('INSERT INTO feeds_local_meta.migrations(name) VALUES($1)', [
          migration.name,
        ]);
        await client.query('COMMIT');
        console.log(`Migration applied: ${migration.name}`);
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
      }
    }
  } finally {
    client?.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(
    `Database migration failed: ${error instanceof Error ? error.message : 'unknown error'}`,
  );
  process.exitCode = 1;
});
