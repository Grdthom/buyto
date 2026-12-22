// Construit la version web (dossier dist) à publier sur GitHub Pages.
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
execSync('npx expo export -p web --clear', { stdio: 'inherit' });
const files = readdirSync('dist', { recursive: true }).map((f) => String(f).replaceAll('\\', '/'))
  .filter((f) => statSync(`dist/${f}`).isFile() && !['sw.js', 'index.html', 'metadata.json'].includes(f)).sort();
const hash = createHash('sha256');
for (const f of ['index.html', ...files]) hash.update(f).update(readFileSync(`dist/${f}`));
const sw = readFileSync('dist/sw.js', 'utf8').replace("'buyto-dev'", `'buyto-${hash.digest('hex').slice(0, 12)}'`)
  .replace('FILES = []', `FILES = ${JSON.stringify(files.map((f) => new URL(`https://x/buyto/${f}`).pathname))}`);
writeFileSync('dist/sw.js', sw);
copyFileSync('dist/index.html', 'dist/404.html'); // Ouvre aussi les liens directs vers une rubrique.
writeFileSync('dist/.nojekyll', '');
