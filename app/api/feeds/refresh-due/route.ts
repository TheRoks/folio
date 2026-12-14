export async function POST() {
  return Response.json(
    { ok: true, skipped: true, refreshed: 0, failed: 0 },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
