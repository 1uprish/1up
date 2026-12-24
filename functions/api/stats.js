function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}
const toMap = (rows) => Object.fromEntries((rows || []).map((r) => [r.day, Number(r.count) || 0]));
export async function onRequestGet({ env }) {
  try {
    const [v, u, p, pd, tp, dp] = await Promise.all([
      env.DB.prepare('SELECT day, count FROM visits ORDER BY day DESC LIMIT 90').all(),
      env.DB.prepare('SELECT day, count FROM unique_visitors ORDER BY day DESC LIMIT 90').all(),
      env.DB.prepare('SELECT slug, count FROM plays ORDER BY count DESC, slug ASC').all(),
      env.DB.prepare('SELECT day, SUM(count) AS count FROM plays_daily GROUP BY day ORDER BY day DESC LIMIT 90').all(),
      env.DB.prepare('SELECT path, count FROM pageviews ORDER BY count DESC, path ASC LIMIT 12').all(),
      env.DB.prepare('SELECT day, SUM(count) AS count FROM pageviews_daily GROUP BY day ORDER BY day DESC LIMIT 90').all(),
    ]);
    const visits = toMap(v.results);
    const unique = toMap(u.results);
    const playsByDay = toMap(pd.results);
    const pageviewsByDay = toMap(dp.results);
    const today = new Date().toISOString().slice(0, 10);
    const games = (p.results || []).map((r) => ({ slug: r.slug, plays: Number(r.count) || 0 }));
    const topPages = (tp.results || []).map((r) => ({ path: r.path, views: Number(r.count) || 0 }));
    const daySet = new Set([...Object.keys(visits), ...Object.keys(unique), ...Object.keys(playsByDay), ...Object.keys(pageviewsByDay)]);
    const daily = Array.from(daySet).sort().reverse().slice(0, 90).map((day) => ({
      day,
      visits: visits[day] || 0,
      uniqueVisitors: unique[day] || 0,
      plays: playsByDay[day] || 0,
      pageviews: pageviewsByDay[day] || 0,
    }));
    const sum = (map) => Object.values(map).reduce((a, n) => a + n, 0);
    return json({
      ok: true,
      totalVisits: sum(visits),
      todayVisits: visits[today] || 0,
      uniqueToday: unique[today] || 0,
      todayUniqueVisitors: unique[today] || 0,
      totalPlays: games.reduce((a, g) => a + g.plays, 0),
      todayPlays: playsByDay[today] || 0,
      totalPageviews: (tp.results || []).reduce((a, r) => a + (Number(r.count) || 0), 0),
      todayPageviews: pageviewsByDay[today] || 0,
      games,
      topPages,
      days: Object.entries(visits).sort((a, b) => b[0].localeCompare(a[0])).map(([day, visits]) => ({ day, visits })),
      daily,
      updatedAt: new Date().toISOString(),
    });
  } catch (e) {
    return json({ ok: false }, 500);
  }
}
