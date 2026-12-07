#!/usr/bin/env node
// Usage: node tools/make-practice-hives.mjs
// Writes learn-src/hives.json: the puzzles for every <hive facts="..." rounds="N"/> in learn-src/, made with
// puzzleForFact from the engine already synced into play.html (as tools/today_data.mjs does). Seeds are fixed, so
// a rebuild gives the same puzzles. Then run python3 tools/build-learn.py, which inlines them into the pages.
// facts: comma-separated, each "mul:AxB" or "add:A+B", where A and B may be ranges "lo..hi", e.g. "mul:7x2..12".
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const root = fileURLToPath(new URL('..', import.meta.url));
const play = readFileSync(join(root, 'play.html'), 'utf8');
const block = play.match(/\/\/ ---- engine: generated[^\n]*\n([\s\S]*?)\/\/ ---- end engine ----/);
if (!block) throw new Error('Missing synced engine markers in play.html');
const E = runInNewContext(block[1] + '\n({ puzzleForFact, makeRng, seedFromString, shuffle, factOf })', {}, { timeout: 30000 });

const src = join(root, 'learn-src');
const files = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : f.endsWith('.html') && files.push(p); } })(src);

const range = s => { const [lo, hi = lo] = s.split('..').map(Number); return Array.from({ length: hi - lo + 1 }, (_, k) => lo + k); };
function expand(spec) {
  const out = new Set();
  for (const item of spec.split(',')) {
    const m = /^(add|mul):([\d.]+)([+x])([\d.]+)$/.exec(item.trim());
    if (!m || (m[1] === 'add') !== (m[3] === '+')) throw new Error(`bad hive facts "${spec}"`);
    for (const a of range(m[2])) for (const b of range(m[4])) {
      // ×1 facts make extra products in the comb (see the times-tables plan), so they are left out.
      if (m[1] === 'mul' && (a < 2 || b < 2)) continue;
      const [x, y] = [a, b].sort((p, q) => p - q);
      out.add(`${m[1]}:${x}${m[3]}${y}`);   // factOf writes the smaller number first
    }
  }
  if (!out.size) throw new Error(`no facts in "${spec}"`);
  return [...out];
}

const hives = {};
files.sort();
for (const f of files) {
  for (const m of readFileSync(f, 'utf8').matchAll(/<hive\b([^>]*)\/>/g)) {
    const a = Object.fromEntries([...m[1].matchAll(/(\w+)="([^"]*)"/g)].map(x => [x[1], x[2]]));
    const rounds = Number(a.rounds || 10), key = `${a.facts}|${rounds}`;
    if (hives[key]) continue;
    const facts = expand(a.facts), rng = E.makeRng(E.seedFromString(key));
    let deck = [];
    hives[key] = Array.from({ length: rounds }, (_, i) => {
      if (!deck.length) deck = E.shuffle(rng, facts.slice());   // every fact once before any repeats
      const fact = deck.pop();
      const add = fact.startsWith('add');
      const p = E.puzzleForFact(fact, E.makeRng(E.seedFromString(`${key}:${i}`)), add ? [4, 5][i % 2] : [5, 7][i % 2]);
      if (E.factOf(p) !== fact || p.cells.some(c => c.d !== 1)) throw new Error(`unexpected puzzle for ${fact}`);
      return { op: p.op, cells: p.cells.map(c => c.n), answer: p.answer, pair: p.pair };
    });
  }
}
writeFileSync(join(src, 'hives.json'), '{\n' + Object.entries(hives).map(([k, v]) => ` ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n');
console.log(`learn-src/hives.json: ${Object.keys(hives).length} hive(s)`);
