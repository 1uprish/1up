function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}
export async function onRequestGet({ env }) {
  try {
    const [v, p] = await Promise.all([
      env.DB.prepare('SELECT day, count FROM visits ORDER BY day DESC LIMIT 90').all(),
      env.DB.prepare('SELECT slug, count FROM plays ORDER BY count DESC, slug ASC').all(),
    ]);
    const days = (v.results || []).map((r) => ({ day: r.day, visits: Number(r.count) }));
    const games = (p.results || []).map((r) => ({ slug: r.slug, plays: Number(r.count) }));
    const today = new Date().toISOString().slice(0, 10);
    const todayRow = days.find((d) => d.day === today);
    return json({
      ok: true,
      totalVisits: days.reduce((a, d) => a + d.visits, 0),
      todayVisits: todayRow ? todayRow.visits : 0,
      totalPlays: games.reduce((a, g) => a + g.plays, 0),
      games,
      days,
      updatedAt: new Date().toISOString(),
    });
  } catch (e) {
    return json({ ok: false }, 500);
  }
}
