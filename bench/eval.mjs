// Scores the witness parser against bench/descriptions.json and counts how often the
// original pipeline (raw text -> image model) would put a negated feature into the prompt.
// Writes bench/parser_eval.json. Usage: node bench/eval.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { parse, lexicon } from '../docs/witness.mjs';

const { items } = JSON.parse(readFileSync(new URL('./descriptions.json', import.meta.url)));
const key = ([s, v]) => `${s}=${v}`;
let tp = 0, fp = 0, fn = 0, statusRight = 0;
const byStatus = { stated: { gold: 0, found: 0 }, hedged: { gold: 0, found: 0 }, negated: { gold: 0, found: 0 } };
const errors = [];
let withNegation = 0;

for (const it of items) {
  const pred = parse(it.text);
  const predMap = new Map(pred.map(a => [`${a.slot}=${a.value}`, a.status]));
  const goldMap = new Map(it.gold.map(g => [key(g), g[2]]));
  for (const [k, st] of goldMap) {
    byStatus[st].gold++;
    if (predMap.has(k)) {
      tp++;
      if (predMap.get(k) === st) { statusRight++; byStatus[st].found++; } else errors.push({ text: it.text, attr: k, gold: st, got: predMap.get(k) });
    } else { fn++; errors.push({ text: it.text, attr: k, gold: st, got: 'missed' }); }
  }
  for (const [k, st] of predMap) if (!goldMap.has(k)) { fp++; errors.push({ text: it.text, attr: k, gold: 'absent', got: st }); }
  if (it.gold.some(g => g[2] === 'negated') || /\bno\b|n't|\bnot\b|clean-shaven/i.test(it.text)) withNegation++;
}

const out = {
  descriptions: items.length,
  goldAttributes: tp + fn,
  precision: tp / (tp + fp),
  recall: tp / (tp + fn),
  statusAccuracyOnFound: statusRight / tp,
  recallWithCorrectStatus: Object.fromEntries(Object.entries(byStatus).map(([k, v]) => [k, { gold: v.gold, correct: v.found, rate: v.found / v.gold }])),
  descriptionsContainingNegation: withNegation,
  lexiconSize: lexicon().length,
  errors,
};
writeFileSync(new URL('../docs/results/parser_eval.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
writeFileSync(new URL('./lexicon.json', import.meta.url), JSON.stringify(lexicon()) + '\n');
console.log(`descriptions ${out.descriptions}, gold attributes ${out.goldAttributes}`);
console.log(`precision ${(100 * out.precision).toFixed(1)}%  recall ${(100 * out.recall).toFixed(1)}%  status accuracy on found ${(100 * out.statusAccuracyOnFound).toFixed(1)}%`);
for (const [k, v] of Object.entries(out.recallWithCorrectStatus)) console.log(`  ${k}: ${v.correct}/${v.gold} found with the right status`);
console.log(`descriptions containing a negation (passed verbatim into the positive prompt by the original pipeline): ${withNegation}/${items.length}`);
for (const e of errors) console.log(`  ✗ ${e.attr}: gold ${e.gold}, got ${e.got}  | ${e.text.slice(0, 70)}`);
