import { classifyRefreshError } from '../../application/refresh-errors.mjs';

export async function recordRefreshFailure(pool, userId, feedId, error, startedAt) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SET LOCAL ROLE authenticated');
    await client.query("SELECT set_config('feeds.user_id', $1, true)", [userId]);
    await client.query(
      `UPDATE public.feeds
       SET refresh_revision=CASE WHEN refresh_error_code IS DISTINCT FROM $1
             THEN gen_random_uuid() ELSE refresh_revision END,
           refresh_error_code=$1, refresh_failed_at=now()
       WHERE id=$2 AND user_id=$3 AND (last_refreshed_at IS NULL OR last_refreshed_at <= $4)`,
      [classifyRefreshError(error), feedId, userId, startedAt],
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
