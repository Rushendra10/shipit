/**
 * Stats proxy — EdgeOne Makers Node Function
 * ==========================================
 *
 * File path cloud-functions/stats/index.ts maps to **POST /stats**.
 *
 * Reads live visit counts for a set of siteIds from the public counter and
 * returns them to the dashboard. Server-side proxied so the browser avoids
 * CORS on the counter service.
 *
 * Body:   { ids: string[] }
 * Return: { counts: { [siteId]: number } }
 */

const COUNTER_NS = 'shipit-rushendra-2026';
const JSON_HEADERS = { 'Content-Type': 'application/json; charset=UTF-8' } as const;

async function readCount(id: string): Promise<number> {
  try {
    const res = await fetch(`https://api.counterapi.dev/v1/${COUNTER_NS}/${encodeURIComponent(id)}/`);
    if (!res.ok) return 0;
    const data = await res.json().catch(() => null) as { count?: number } | null;
    return typeof data?.count === 'number' ? data.count : 0;
  } catch {
    return 0;
  }
}

export async function onRequestPost(context: any): Promise<Response> {
  let ids: string[] = [];
  try {
    const body = await context.request.json();
    if (Array.isArray(body?.ids)) {
      ids = body.ids.filter((x: unknown): x is string => typeof x === 'string' && x.length > 0).slice(0, 100);
    }
  } catch {
    // empty body → empty result
  }

  const counts: Record<string, number> = {};
  await Promise.all(ids.map(async (id) => { counts[id] = await readCount(id); }));

  return new Response(JSON.stringify({ counts }), { status: 200, headers: JSON_HEADERS });
}
