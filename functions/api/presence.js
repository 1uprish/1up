const SLUG = /^[a-z0-9-]{2,40}$/;
const SID = /^[a-z0-9]{8,64}$/i;
const TTL = 10000;
const BOT_RE = /bot|crawler|spider|slurp|headless|lighthouse|pagespeed|curl\/|wget\/|python-|httpx|axios|node-fetch|go-http-client|java\/|okhttp|libwww|scrapy/i;
function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}
async function activeCount(env, cutoff) {
  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM presence WHERE seen >= ?').bind(cutoff).first();
  return row ? Number(row.n) || 0 : 0;
}
export async function onRequestGet({ env }) {
  try {
    const playing = await activeCount(env, Date.now() - TTL);
    return json({ ok: true, playing });
  } catch (e) {
    return json({ ok: false }, 500);
  }
}
export async function onRequestPost({ request, env }) {
  try {
    const now = Date.now();
    const cutoff = now - TTL;
    const ua = request.headers.get('User-Agent') || '';
    if (BOT_RE.test(ua)) return json({ ok: true, playing: await activeCount(env, cutoff), skipped: 'bot' });
    const body = await request.json().catch(() => ({}));
    const slug = String((body && body.slug) || '');
    const sid = String((body && body.sid) || '').replace(/[^a-z0-9]/gi, '').slice(0, 64);
    if (!SLUG.test(slug) || !SID.test(sid)) return json({ ok: false }, 400);
    const stmts = [env.DB.prepare('DELETE FROM presence WHERE seen < ?').bind(cutoff)];
    if (body.action === 'leave') {
      stmts.push(env.DB.prepare('DELETE FROM presence WHERE sid = ?').bind(sid));
    } else {
      stmts.push(env.DB.prepare('INSERT INTO presence (sid, slug, seen) VALUES (?, ?, ?) ON CONFLICT(sid) DO UPDATE SET slug = excluded.slug, seen = excluded.seen').bind(sid, slug, now));
    }
    stmts.push(env.DB.prepare('SELECT COUNT(*) AS n FROM presence WHERE seen >= ?').bind(cutoff));
    const res = await env.DB.batch(stmts);
    const last = res[res.length - 1];
    const playing = Number(last && last.results && last.results[0] && last.results[0].n) || 0;
    return json({ ok: true, playing });
  } catch (e) {
    return json({ ok: false }, 500);
  }
}
