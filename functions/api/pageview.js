function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}
function cleanPath(raw) {
  let p = String(raw || '/').split('?')[0].split('#')[0].slice(0, 160);
  if (!p.startsWith('/')) p = '/';
  if (!/^\/[A-Za-z0-9/_.-]*$/.test(p)) p = '/';
  if (p.length > 1 && p.endsWith('/')) p = p.replace(/\/+$/, '') + '/';
  return p;
}
export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json().catch(() => ({}));
    const path = cleanPath(body && body.path);
    const day = new Date().toISOString().slice(0, 10);
    await env.DB.batch([
      env.DB.prepare('INSERT INTO pageviews (path, count) VALUES (?, 1) ON CONFLICT(path) DO UPDATE SET count = count + 1').bind(path),
      env.DB.prepare('INSERT INTO pageviews_daily (day, path, count) VALUES (?, ?, 1) ON CONFLICT(day, path) DO UPDATE SET count = count + 1').bind(day, path),
    ]);
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false }, 500);
  }
}
