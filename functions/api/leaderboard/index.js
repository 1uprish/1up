import { boardPayload, cleanGame, cleanVariant, fail, json, tokenFromRequest } from '../../_lib/leaderboard.js';

export async function onRequestGet({ request, env }) {
  try {
    const db = env.LEADERBOARD_DB;
    if (!db) return fail('unavailable', 503);
    const url = new URL(request.url);
    const game = cleanGame(url.searchParams.get('game'));
    if (!game) return fail('bad_game', 400);
    const variant = cleanVariant(url.searchParams.get('variant'));
    const rawLimit = Number(url.searchParams.get('limit')) || 25;
    const limit = Math.max(1, Math.min(100, Math.floor(rawLimit)));
    const payload = await boardPayload(db, { game, variant, limit, token: tokenFromRequest(request) });
    return json(payload);
  } catch (e) {
    return fail('server_error', 500);
  }
}
