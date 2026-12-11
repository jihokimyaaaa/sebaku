import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const IGNORE_DIRS = new Set(['node_modules', 'public', '.git', '.vercel', 'data']);

function collectScripts(dir) {
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectScripts(full));
    } else if (entry.name.endsWith('.js') || entry.name.endsWith('.mjs')) {
      results.push(full);
    }
  }
  return results;
}

const scripts = collectScripts(ROOT);
for (const file of scripts) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}

for (const required of ['index.html', 'styles.css', 'reference-overrides.css', 'vercel.json']) {
  const full = join(ROOT, required);
  if (!existsSync(full)) throw new Error(`Missing required file: ${required}`);
}

JSON.parse(readFileSync(join(ROOT, 'vercel.json'), 'utf8'));
console.log(`Lint OK: checked ${scripts.length} JS/MJS files and project configuration.`);
