// Build dist/ and publish it to Cloudflare Pages (the live host).
// GitHub Pages is deployed from main by .github/workflows/deploy.yml on push.
// Usage: npm run deploy
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CF_PROJECT = '1up';

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: 'inherit', ...opts });

console.log('› build');
run('node', ['scripts/build.mjs'], { cwd: root });

console.log('› deploy to Cloudflare Pages (' + CF_PROJECT + ')');
run('npx', ['--yes', 'wrangler@4', 'pages', 'deploy', 'dist', '--project-name=' + CF_PROJECT, '--branch=main'], {
  cwd: root,
  env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' },
});

console.log('✓ deployed to Cloudflare Pages. Push main to update GitHub Pages and trigger CI deploys.');
