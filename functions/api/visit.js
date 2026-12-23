function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}
export async function onRequestPost({ env }) {
  try {
    const day = new Date().toISOString().slice(0, 10);
    await env.DB.prepare('INSERT INTO visits (day, count) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET count = count + 1').bind(day).run();
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false }, 500);
  }
}
