import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const OUT = join(ROOT, 'public');

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'images'), { recursive: true });

const staticFiles = [
  'index.html',
  'app.js',
  'styles.css',
  'reference-overrides.css',
  'favicon.svg',
  'images/cookies.jpg',
  'images/produce.jpg',
  'images/silso.jpg',
  'images/brand-logo.png',
];

for (const file of staticFiles) {
  const src = join(ROOT, file);
  if (!existsSync(src)) {
    throw new Error(`Missing required static asset: ${file}`);
  }
  cpSync(src, join(OUT, file));
}

console.log(`Built ${staticFiles.length} static assets into public/`);
