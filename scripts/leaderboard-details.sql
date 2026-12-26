-- Migration for live D1 database 1up-leaderboard: per-game details beside the best score.
-- Run once with: npx wrangler@4 d1 execute 1up-leaderboard --remote --file=scripts/leaderboard-details.sql
ALTER TABLE scores ADD COLUMN details TEXT NOT NULL DEFAULT '[]';
