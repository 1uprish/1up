import { cleanGame, fail, json } from '../../_lib/leaderboard.js';

export async function onRequestGet({ request, env }) {
  try {
    const db = env.LEADERBOARD_DB;
    if (!db) return fail('unavailable', 503);
    const url = new URL(request.url);
    const game = cleanGame(url.searchParams.get('game'));
    if (!game) return fail('bad_game', 400);
    const res = await db.prepare(
      'SELECT variant, COUNT(*) AS count FROM scores WHERE game = ? GROUP BY variant ORDER BY count DESC, variant ASC'
    ).bind(game).all();
    const variants = (res.results || []).map((row) => ({
      variant: row.variant || '',
      count: Number(row.count) || 0,
    }));
    return json({ ok: true, game, variants });
  } catch (e) {
    return fail('server_error', 500);
  }
}
