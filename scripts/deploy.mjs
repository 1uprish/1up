// Build dist/, publish it to Cloudflare Pages (the live host), then mirror it to GitHub Pages.
// Usage: npm run deploy
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CF_PROJECT = '1up';
const REPO = '1uprish/1up';
const REMOTE = `https://github.com/${REPO}.git`;
const DIST = join(root, 'dist');
const WORK = join(tmpdir(), '1up-pages-deploy');

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: 'inherit', ...opts });

console.log('› build');
run('node', ['scripts/build.mjs'], { cwd: root });

console.log('› deploy to Cloudflare Pages (' + CF_PROJECT + ')');
run('npx', ['--yes', 'wrangler@4', 'pages', 'deploy', 'dist', '--project-name=' + CF_PROJECT, '--branch=main'], {
  cwd: root,
  env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' },
});

console.log('› mirror to GitHub Pages (' + REPO + ')');
rmSync(WORK, { recursive: true, force: true });
mkdirSync(WORK, { recursive: true });
run('git', ['clone', '--depth', '1', REMOTE, WORK], { stdio: 'pipe' });

// Replace everything except .git with the fresh build.
for (const name of readdirSync(WORK)) {
  if (name !== '.git') rmSync(join(WORK, name), { recursive: true, force: true });
}
for (const name of readdirSync(DIST)) cpSync(join(DIST, name), join(WORK, name), { recursive: true });
writeFileSync(join(WORK, '.nojekyll'), '');
writeFileSync(join(WORK, 'CNAME'), '1uprish.space\n');

run('git', ['add', '-A'], { cwd: WORK });
const status = execFileSync('git', ['status', '--porcelain'], { cwd: WORK, encoding: 'utf8' });
if (!status.trim()) {
  console.log('✓ GitHub mirror already matches dist');
} else {
  const stamp = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  run('git', ['-c', 'user.name=1UP deploy', '-c', 'user.email=deploy@1uprish.space', 'commit', '-m', 'Deploy ' + stamp], { cwd: WORK });
  run('git', ['push', 'origin', 'main'], { cwd: WORK });
}
console.log('✓ live at https://1uprish.space (Cloudflare Pages) and mirrored to GitHub Pages');
