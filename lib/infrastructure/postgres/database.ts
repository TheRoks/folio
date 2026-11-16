import 'server-only';
import type { Pool } from 'pg';
import { createPostgresPool } from './pool.mjs';

const globalForPostgres = globalThis as typeof globalThis & { folioPostgresPool?: Pool };

export function postgresPool(): Pool {
  return (globalForPostgres.folioPostgresPool ??= createPostgresPool());
}
const tables = new Set([
  'feeds',
  'folders',
  'articles',
  'boards',
  'board_articles',
  'reader_preferences',
]);
type Value = string | number | boolean | null;
type Result = { data: unknown; error: Error | null };
function identifier(name: string) {
  if (!/^[a-z_]+$/.test(name)) throw new Error('Invalid database field.');
  return `"${name}"`;
}
class Query implements PromiseLike<Result> {
  private operation = 'select';
  private fields = '*';
  private rows: Record<string, Value>[] = [];
  private conditions: { field: string; values: Value[]; multiple: boolean }[] = [];
  private orders: string[] = [];
  private bounds = '';
  private one = false;
  private returning = false;
  private ignore = false;
  private updateContentHtml = false;
  constructor(
    private table: string,
    private userId: string,
  ) {
    if (!tables.has(table)) throw new Error('Invalid table.');
  }
  select(fields = '*') {
    this.fields =
      fields === '*'
        ? '*'
        : fields
            .split(',')
            .map((x) => identifier(x.trim()))
            .join(',');
    if (this.operation !== 'select') this.returning = true;
    return this;
  }
  insert(rows: Record<string, Value> | Record<string, Value>[]) {
    this.operation = 'insert';
    this.rows = Array.isArray(rows) ? rows : [rows];
    return this;
  }
  upsert(
    rows: Record<string, Value> | Record<string, Value>[],
    options?: { ignoreDuplicates?: boolean; onConflict?: string; updateContentHtml?: boolean },
  ) {
    this.operation = 'insert';
    this.ignore = Boolean(options?.ignoreDuplicates) || this.table === 'board_articles';
    this.updateContentHtml = this.table === 'articles' && options?.updateContentHtml === true;
    this.rows = Array.isArray(rows) ? rows : [rows];
    return this;
  }
  update(row: Record<string, Value>) {
    this.operation = 'update';
    this.rows = [row];
    return this;
  }
  delete() {
    this.operation = 'delete';
    return this;
  }
  eq(field: string, value: Value) {
    this.conditions.push({ field, values: [value], multiple: false });
    return this;
  }
  in(field: string, values: Value[]) {
    this.conditions.push({ field, values, multiple: true });
    return this;
  }
  order(field: string, options?: { ascending?: boolean }) {
    this.orders.push(`${identifier(field)} ${options?.ascending === false ? 'DESC' : 'ASC'}`);
    return this;
  }
  range(start: number, end: number) {
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start)
      throw new Error('Invalid range.');
    this.bounds = ` LIMIT ${end - start + 1} OFFSET ${start}`;
    return this;
  }
  single() {
    this.one = true;
    return this;
  }
  private async execute(): Promise<Result> {
    let client;
    try {
      client = await postgresPool().connect();
      await client.query('BEGIN');
      await client.query('SET LOCAL ROLE authenticated');
      await client.query("SELECT set_config('feeds.user_id', $1, true)", [this.userId]);
      const table = identifier(this.table);
      let result: Record<string, unknown>[] = [];
      if (this.operation === 'insert') {
        for (const row of this.rows) {
          const keys = Object.keys(row);
          const conflict = this.updateContentHtml
            ? ' ON CONFLICT (feed_id, external_id) DO UPDATE SET title=EXCLUDED.title, url=EXCLUDED.url, content=EXCLUDED.content, content_html=EXCLUDED.content_html, excerpt=EXCLUDED.excerpt, image_url=EXCLUDED.image_url, publisher_published_at=EXCLUDED.publisher_published_at, published_at=COALESCE(EXCLUDED.publisher_published_at, articles.first_seen_at), author=EXCLUDED.author, categories=EXCLUDED.categories, comments_url=EXCLUDED.comments_url, source_name=EXCLUDED.source_name, source_url=EXCLUDED.source_url, enclosure_url=EXCLUDED.enclosure_url, enclosure_type=EXCLUDED.enclosure_type, enclosure_length=EXCLUDED.enclosure_length'
            : this.ignore
              ? ' ON CONFLICT DO NOTHING'
              : '';
          const returning = this.returning ? ` RETURNING ${this.fields}` : '';
          const query = `INSERT INTO ${table} (${keys.map(identifier).join(',')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(',')})${conflict}${returning}`;
          const response = await client.query(
            query,
            keys.map((k) => row[k]),
          );
          result.push(...response.rows);
        }
      } else {
        const args: Value[] = [];
        const bind = (v: Value) => {
          args.push(v);
          return `$${args.length}`;
        };
        let statement: string;
        if (this.operation === 'update') {
          const row = this.rows[0];
          if (!row) throw new Error('Missing update values.');
          statement = `UPDATE ${table} SET ${Object.entries(row)
            .map(([k, value]) => `${identifier(k)} = ${bind(value)}`)
            .join(',')}`;
        } else
          statement =
            this.operation === 'delete'
              ? `DELETE FROM ${table}`
              : `SELECT ${this.fields} FROM ${table}`;
        const conditions = this.conditions.map(({ field, values, multiple }) => {
          if (multiple)
            return values.length
              ? `${identifier(field)} IN (${values.map(bind).join(',')})`
              : 'FALSE';
          const value = values[0];
          if (value === undefined) throw new Error('Missing condition value.');
          return `${identifier(field)} = ${bind(value)}`;
        });
        if (conditions.length) statement += ` WHERE ${conditions.join(' AND ')}`;
        if (this.operation === 'select')
          statement += `${this.orders.length ? ` ORDER BY ${this.orders.join(',')}` : ''}${this.bounds}`;
        result = (await client.query(statement, args)).rows;
      }
      if (this.one && result.length !== 1) throw new Error('Expected one database row.');
      await client.query('COMMIT');
      // PostgreSQL timestamps arrive as Date objects; client components need plain values.
      const plain = result.map((row) =>
        Object.fromEntries(
          Object.entries(row).map(([key, value]) => [
            key,
            value instanceof Date ? value.toISOString() : value,
          ]),
        ),
      );
      return { data: this.one ? plain[0] : plain, error: null };
    } catch (error) {
      if (client) await client.query('ROLLBACK').catch(() => {});
      return { data: null, error: error instanceof Error ? error : new Error('Database error.') };
    } finally {
      client?.release();
    }
  }
  then<TResult1 = Result, TResult2 = never>(
    resolve?: ((value: Result) => TResult1 | PromiseLike<TResult1>) | null,
    reject?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2> {
    return this.execute().then(resolve, reject);
  }
}
export const postgresDatabase = (userId: string) => ({
  from: (table: string) => new Query(table, userId),
});
