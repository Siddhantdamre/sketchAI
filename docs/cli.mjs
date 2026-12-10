#!/usr/bin/env node
// Compile a witness description from the command line.
//   node docs/cli.mjs "tall man, maybe 40, beard or stubble, no glasses"
//   echo "..." | node docs/cli.mjs --json
import { compile } from './witness.mjs';

const args = process.argv.slice(2);
const json = args.includes('--json');
let text = args.filter(a => a !== '--json').join(' ');
if (!text) text = await new Promise(r => { let s = ''; process.stdin.on('data', d => (s += d)).on('end', () => r(s)); });
const c = compile(text);
if (json) { process.stdout.write(JSON.stringify(c) + '\n'); process.exit(0); }
console.log('attributes:');
for (const a of c.attributes) console.log(`  ${a.status.padEnd(8)} ${a.slot}: ${a.value}`);
if (c.contradictions.length) console.log('contradictions:', c.contradictions.map(x => `${x.slot} (${x.values.join(' vs ')})`).join('; '));
console.log('not described (the image model will invent these):', c.unspecified.join(', ') || 'none');
c.variants.forEach((v, i) => console.log(`variant ${i + 1}${v.assumes.length ? ` [assumes: ${v.assumes.join(', ')}]` : ''}:\n  ${v.prompt}`));
console.log('negative prompt:', c.negativePrompt);
