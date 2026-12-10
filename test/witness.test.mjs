import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse, compile, contradictions, lexicon } from '../docs/witness.mjs';
import { renderSketch } from '../docs/sketch.mjs';

const find = (attrs, slot, value) => attrs.find(a => a.slot === slot && a.value === value);

test('stated, hedged and negated are kept apart', () => {
  const a = parse("Tall man, maybe a goatee, wasn't wearing glasses");
  assert.equal(find(a, 'height', 'tall').status, 'stated');
  assert.equal(find(a, 'facial_hair', 'goatee').status, 'hedged');
  assert.equal(find(a, 'eyewear', 'glasses').status, 'negated');
});

test('"not sure about a tattoo" is uncertainty, not absence', () => {
  assert.equal(find(parse('I am not sure about a tattoo on his neck'), 'marks', 'tattoo on neck').status, 'hedged');
});

test('clean-shaven negates every kind of facial hair', () => {
  const a = parse('a clean-shaven man');
  for (const v of ['beard', 'mustache', 'goatee', 'stubble']) assert.equal(find(a, 'facial_hair', v).status, 'negated');
});

test('pronouns are not negated or hedged by nearby words', () => {
  assert.equal(find(parse("I couldn't see his face"), 'sex', 'male').status, 'stated');
});

test('"light brown" is one colour; "brown or black" are two hedged alternatives', () => {
  assert.ok(find(parse('light brown hair'), 'hair_color', 'light brown'));
  const a = parse('brown or black hair');
  assert.equal(find(a, 'hair_color', 'brown').status, 'hedged');
  assert.equal(find(a, 'hair_color', 'black').status, 'hedged');
});

test('compile: alternatives become variants, negations go to the negative prompt, gaps are reported', () => {
  const c = compile("Thirty-ish guy with a beard or stubble, wasn't wearing glasses");
  assert.equal(c.variants.length, 2);
  assert.ok(c.variants[0].prompt.includes('beard') && !c.variants[0].prompt.includes('stubble'));
  assert.ok(c.variants[1].prompt.includes('stubble') && !c.variants[1].prompt.includes('beard'));
  assert.ok(c.negativePrompt.includes('glasses'));
  assert.ok(!c.variants.some(v => v.prompt.includes('glasses')), 'a negated feature never reaches the positive prompt');
  assert.ok(c.unspecified.includes('hair_color'));
});

test('alternatives survive truncation to 4 variants', () => {
  const c = compile('She had long blonde or maybe light brown hair, no glasses. I think she had freckles.');
  const prompts = c.variants.map(v => v.prompt).join(' | ');
  assert.ok(prompts.includes('blonde hair') && prompts.includes('light brown hair'));
});

test('contradictions are flagged, tones are not', () => {
  assert.deepEqual(contradictions(parse('He had black hair. His hair was brown.')), [{ slot: 'hair_color', values: ['black', 'brown'] }]);
  assert.deepEqual(contradictions(parse('dark brown hair')), []);
});

test('regression: "mustache" (US spelling) is recognised', () => {
  assert.ok(find(parse('a mustache'), 'facial_hair', 'mustache'));
});

test('benchmark floor on the hand-labelled set (in-sample)', () => {
  const r = JSON.parse(readFileSync(new URL('../docs/results/parser_eval.json', import.meta.url)));
  assert.ok(r.precision >= 0.95 && r.recall >= 0.95, JSON.stringify({ p: r.precision, r: r.recall }));
  assert.equal(r.recallWithCorrectStatus.negated.correct, r.recallWithCorrectStatus.negated.gold);
});

test('lexicon is clean words only', () => {
  const l = lexicon();
  assert.ok(l.length > 100);
  assert.ok(l.every(w => /^[a-z][a-z'-]+$/.test(w)));
  assert.ok(l.includes('goatee') && l.includes('beanie'));
});

test('sketch: hedged features are dashed, negated ones absent, undescribed hair marked "?"', () => {
  const hedged = renderSketch(compile('a man, maybe a beard'), 0);
  assert.match(hedged, /stroke-dasharray="6 4"/);
  const neg = renderSketch(compile('a man with no glasses'));
  assert.doesNotMatch(neg, /<rect x="\d+" y="\d+" width="38"/);
  assert.match(neg, />\?</);
  assert.match(renderSketch(compile('a man with glasses')), /width="38"/);
});
