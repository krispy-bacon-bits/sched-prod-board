import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const appDir = path.join(root, 'app');
const distDir = path.join(root, 'dist');

function getGitSha() {
  if (process.env.BUILD_SHA) return process.env.BUILD_SHA.trim();
  try {
    return execSync('git rev-parse HEAD', { cwd: root, encoding: 'utf8' }).trim();
  } catch {
    return 'dev';
  }
}

function getConfig() {
  if (process.env.BOARD_API && process.env.BOARD_SESSION) {
    return { api: process.env.BOARD_API, session: process.env.BOARD_SESSION };
  }
  const sessionFile = path.resolve(root, '..', '.private', 'session.json');
  if (fs.existsSync(sessionFile)) {
    const parsed = JSON.parse(fs.readFileSync(sessionFile, 'utf8'));
    if (parsed.api && parsed.session) {
      return { api: parsed.api, session: parsed.session };
    }
  }
  return null;
}

const sha = getGitSha();
const cfg = getConfig();

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

for (const entry of fs.readdirSync(appDir)) {
  const src = path.join(appDir, entry);
  const dst = path.join(distDir, entry);
  fs.cpSync(src, dst, { recursive: true });
}

const indexPath = path.join(distDir, 'index.html');
const indexHtml = fs.readFileSync(indexPath, 'utf8').replaceAll('__BUILD_SHA__', sha);
fs.writeFileSync(indexPath, indexHtml, 'utf8');

if (cfg) {
  const configJs = [
    '// Built configuration for the deployed incident board.',
    `export const API = ${JSON.stringify(cfg.api)};`,
    `export const SESSION = ${JSON.stringify(cfg.session)};`,
    '',
  ].join('\n');
  fs.writeFileSync(path.join(distDir, 'config.js'), configJs, 'utf8');
}

console.log(`Built dist/ for sha=${sha} (config=${cfg ? 'injected' : 'template'})`);
