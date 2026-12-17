// Typecheck that separates the prototype's own code from files copied from production.
// Production's files don't pass the prototype's strict tsconfig (unused locals, implicit any, ...).
// Those errors are production's; they are listed in src/prototype/productionFiles.json and counted
// separately so they can't hide new errors in prototype code.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const { files } = JSON.parse(readFileSync('src/prototype/productionFiles.json', 'utf8'));
const production = new Set(files);

const r = spawnSync('npx', ['tsc', '--noEmit', '-p', 'tsconfig.app.json'], { encoding: 'utf8', shell: true });
const lines = `${r.stdout}${r.stderr}`.split('\n').filter((l) => /\berror TS\d+/.test(l));
const mine = [];
let prod = 0;
for (const l of lines) {
  const file = l.slice(0, l.indexOf('(')).replace(/\\/g, '/');
  if (production.has(file)) prod += 1;
  else mine.push(l);
}
mine.forEach((l) => console.log(l));
console.log(`\nTypecheck: ${mine.length} error(s) in prototype code; ${prod} in files copied from production (ignored).`);
process.exit(mine.length > 0 ? 1 : 0);
