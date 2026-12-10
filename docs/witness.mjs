// Witness-description compiler: free text -> attributes with an explicit status.
//   stated  : the witness said it plainly
//   hedged  : said with a hedge ("maybe", "I think", "-ish") or as an alternative ("brown or black")
//   negated : explicitly absent ("no beard", "wasn't wearing glasses", "clean-shaven")
// Nothing is inferred: a slot the witness did not mention stays "unspecified", and the
// compiled prompt says so instead of letting the image model invent it silently.
// Dependency-free; runs in Node and in the browser.

export const SLOTS = ['sex', 'age', 'height', 'build', 'face', 'complexion', 'hair_color', 'hair', 'facial_hair', 'eyes', 'eyewear', 'marks', 'headwear'];
// slots where two different stated values contradict each other
const SINGLE = new Set(['sex', 'age', 'height', 'build', 'face', 'complexion', 'hair_color', 'eyes']);

// Clause-wide hedges qualify everything in the clause; local hedges only the next few words.
const CLAUSE_HEDGES = /\b(i think|i guess|i believe|i'm not sure|i am not sure|not sure|unsure|not certain|i don't remember|probably|possibly|might have|may have|could have)\b/;
const LOCAL_HEDGES = new Set(['maybe', 'perhaps', 'about', 'around', 'roughly', 'approximately', 'kind', 'kinda', 'sort', 'sorta', 'like', 'possibly', 'probably']);
const UNCERTAIN_PHRASES = /\b(not sure|not certain|don't remember|do not remember|can't remember|cannot remember)\b/g;
const NEGATORS = new Set(['no', 'not', 'without', 'never', "wasn't", 'wasnt', "didn't", 'didnt', "doesn't", "isn't", "hasn't", "hadn't", 'none', 'nor', "weren't", "don't"]);

const COLORS = { black: 'black', brown: 'brown', brunette: 'brown', blonde: 'blonde', blond: 'blonde', fair: 'blonde', red: 'red', ginger: 'red', auburn: 'auburn', gray: 'gray', grey: 'gray', white: 'white', silver: 'gray', dark: 'dark', light: 'light', sandy: 'sandy-blonde' };
const HAIR_STYLE = { short: 'short', long: 'long', 'shoulder-length': 'shoulder-length', curly: 'curly', wavy: 'wavy', straight: 'straight', messy: 'messy', spiky: 'spiky', thinning: 'thinning', receding: 'receding hairline', slicked: 'slicked back', greasy: 'greasy' };
const EYE_COLORS = { blue: 'blue', brown: 'brown', green: 'green', hazel: 'hazel', gray: 'gray', grey: 'gray', dark: 'dark', light: 'light' };

// Terms that do not need a context word. Each: [regex, slot, value]
const TERMS = [
  [/\b(man|male|guy|gentleman|boy|he|his|him)\b/, 'sex', 'male'],
  [/\b(woman|female|lady|girl|she|her)\b/, 'sex', 'female'],
  [/\btall\b/, 'height', 'tall'],
  [/\baverage height\b|\bmedium height\b/, 'height', 'average height'],
  [/\b(thin|skinny|slim|slender|lanky|wiry)\b(?!\s+(face|hair|lips|mustache|moustache|beard))/, 'build', 'slim'],
  [/\b(heavy|heavyset|heavy-set|stocky|overweight|fat|chubby|large|big)\b(?!\s+(nose|ears|eyes|beard|scar|tattoo))/, 'build', 'heavy'],
  [/\b(muscular|athletic|built|broad-shouldered|broad shoulders)\b/, 'build', 'athletic'],
  [/\b(medium|average) build\b/, 'build', 'medium'],
  [/\bround face\b|\bface was round\b/, 'face', 'round'],
  [/\b(oval) face\b/, 'face', 'oval'],
  [/\b(square|angular|chiseled|strong) (face|jaw|jawline)\b/, 'face', 'square'],
  [/\b(thin|narrow|long|gaunt) face\b/, 'face', 'narrow'],
  [/\b(pale|fair|light|olive|tan|tanned|dark|brown)[- ]?(skin|skinned|complexion)\b/, 'complexion', m => ({ tanned: 'tan' }[m[1]] || m[1])],
  [/\bbald\b/, 'hair', 'bald'],
  [/\bshaved head\b|\bshaven head\b|\bhead (was )?shaved\b/, 'hair', 'shaved head'],
  [/\bbuzz ?cut\b|\bcrew ?cut\b/, 'hair', 'buzz cut'],
  [/\bponytail\b/, 'hair', 'ponytail'],
  [/\bbraids?\b|\bbraided\b/, 'hair', 'braids'],
  [/\bdreadlocks\b|\bdreads\b|\blocs\b/, 'hair', 'dreadlocks'],
  [/\bcornrows\b/, 'hair', 'cornrows'],
  [/\bafro\b/, 'hair', 'afro'],
  [/\bmullet\b/, 'hair', 'mullet'],
  [/\bbun\b/, 'hair', 'bun'],
  [/\bfringe\b|\bbangs\b/, 'hair', 'bangs'],
  [/\breceding hairline\b|\bhairline was receding\b/, 'hair', 'receding hairline'],
  [/\b(full )?beard(ed)?\b/, 'facial_hair', 'beard'],
  [/\bgoatee\b/, 'facial_hair', 'goatee'],
  [/\bm(?:u|o|ou)stache\b|\bstache\b/, 'facial_hair', 'mustache'],
  [/\bstubble\b|\bfive o'?clock shadow\b|\bunshaven\b/, 'facial_hair', 'stubble'],
  [/\bsideburns\b/, 'facial_hair', 'sideburns'],
  [/\bsunglasses\b|\bshades\b/, 'eyewear', 'sunglasses'],
  [/\b(?<!sun)glasses\b|\bspectacles\b|\bspecs\b/, 'eyewear', 'glasses'],
  [/\bbaseball cap\b|\bcap\b/, 'headwear', 'cap'],
  [/\bbeanie\b|\bwoolly hat\b|\bknit hat\b|\btoque\b/, 'headwear', 'beanie'],
  [/\bhood(ie)? (was )?up\b|\bhood\b/, 'headwear', 'hood'],
  [/\bbalaclava\b|\bski mask\b/, 'headwear', 'balaclava'],
  [/\b(head ?scarf|hijab)\b/, 'headwear', 'headscarf'],
  [/\bturban\b/, 'headwear', 'turban'],
  [/\b(?<!baseball |woolly |knit )hat\b/, 'headwear', 'hat'],
];
const MARKS = ['scar', 'tattoo', 'mole', 'freckles', 'piercing', 'birthmark', 'acne', 'wrinkles'];
const PLACES = ['left cheek', 'right cheek', 'cheek', 'forehead', 'chin', 'neck', 'nose', 'lip', 'eyebrow', 'jaw', 'temple', 'ear', 'eye'];

const AGE_WORDS = [
  [/\bteen(age|ager)?s?\b/, 'teens'], [/\byoung\b/, 'young adult'], [/\bmiddle[- ]aged\b/, 'middle-aged'],
  [/\b(elderly|old man|old woman|old lady|old guy|older)\b/, 'elderly'],
];
const WORD_DECADE = { twenty: '20s', thirty: '30s', forty: '40s', fifty: '50s', sixty: '60s', seventy: '70s' };
const DECADES = { teens: 'teens', twenties: '20s', thirties: '30s', forties: '40s', fifties: '50s', sixties: '60s', seventies: '70s', '20s': '20s', '30s': '30s', '40s': '40s', '50s': '50s', '60s': '60s', '70s': '70s' };

function clauses(text) {
  // split on sentence punctuation, semicolons, commas and "but"; keep "or" inside a clause
  return text.toLowerCase().replace(/[“”]/g, '"').replace(/’/g, "'")
    .split(/[.;!?\n]+|,|\bbut\b|\band\b(?=\s+(he|she|they|his|her|their|wearing|had|has|was|no|a|an)\b)/)
    .map(s => (s || '').trim()).filter(s => s && s.length > 1 && !/^(he|she|they|his|her|their|wearing|had|has|was|no|a|an)$/.test(s));
}

function negatedBefore(clause, index) {
  // "not sure about a tattoo" is uncertainty, not absence
  const before = clause.slice(0, index).replace(UNCERTAIN_PHRASES, ' ').split(/\s+/).filter(Boolean).slice(-4);
  return before.some(w => NEGATORS.has(w.replace(/[^a-z']/g, '')) || /n't$/.test(w));
}

function hedgedAt(clause, index, len = 1) {
  if (CLAUSE_HEDGES.test(clause)) return true;
  const before = clause.slice(0, index).split(/\s+/).filter(Boolean).slice(-3);
  if (before.some(w => LOCAL_HEDGES.has(w.replace(/[^a-z]/g, '')))) return true;
  const after = clause.slice(index).split(/\s+/).filter(Boolean);
  if (/ish\b/.test(after.slice(0, len).join(' '))) return true;
  // alternatives: "brown or black", "a beard or stubble"
  return before[before.length - 1] === 'or' || after[len] === 'or';
}

export function parse(text) {
  const attrs = [];
  const add = (slot, value, clause, idx, extra = {}) => {
    const len = extra.len || 1;
    let status = negatedBefore(clause, idx) ? 'negated' : hedgedAt(clause, idx, len) ? 'hedged' : 'stated';
    if (extra.forceNegated) status = 'negated';
    attrs.push({ slot, value, status, evidence: clause, ...extra.info });
  };

  for (const clause of clauses(text)) {
    // clean-shaven negates every kind of facial hair
    if (/\bclean[- ]?shaven\b/.test(clause)) for (const v of ['beard', 'mustache', 'goatee', 'stubble']) add('facial_hair', v, clause, 0, { forceNegated: true });

    for (const [re, slot, value] of TERMS) {
      const m = clause.match(re);
      if (!m) continue;
      if (slot === 'sex' && attrs.some(a => a.slot === 'sex')) continue; // pronouns repeat; first mention wins
      if (slot === 'headwear' && value === 'hood' && /hoodie(?! (was )?up)/.test(clause) && !/hood (was )?up/.test(clause)) continue;
      // a pronoun is grammar, not a claim: "I couldn't see his face" does not negate "male",
      // and "I think she was in her forties" hedges the age, not the sex
      if (slot === 'sex' && /^(he|his|him|she|her)$/.test(m[0])) { attrs.push({ slot, value, status: 'stated', evidence: clause }); continue; }
      add(slot, typeof value === 'function' ? value(m) : value, clause, m.index);
    }

    // height: "short" only when it is not about hair; feet/inches
    const short = clause.match(/\bshort\b(?!\s+(\w+\s+)?(hair|beard|sleeves?|cut))/);
    if (short && !/\bhair\b[^,]*\bshort\b/.test(clause)) add('height', 'short', clause, short.index);
    const ft = clause.match(/\b([4-7])\s*(?:foot|feet|ft|')\s*(\d{1,2})?/);
    if (ft) add('height', `${ft[1]}'${ft[2] || 0}"`, clause, ft.index);

    // age
    const dec = clause.match(/\b(early|mid|late)?[- ]?(teens|twenties|thirties|forties|fifties|sixties|seventies|20s|30s|40s|50s|60s|70s)\b/);
    if (dec) add('age', `${dec[1] ? dec[1] + ' ' : ''}${DECADES[dec[2]]}`, clause, dec.index);
    const num = clause.match(/\b(?:aged?\s+)?(\d{2})\s*(?:-?ish|years? old|yo\b|year-old)/) || clause.match(/\baged?\s+(\d{2})\b/);
    if (num && +num[1] >= 13 && +num[1] <= 95) add('age', `about ${num[1]}`, clause, num.index);
    const word = clause.match(/\b(twenty|thirty|forty|fifty|sixty|seventy)[- ]?(ish|something|odd)\b/);
    if (word) add('age', WORD_DECADE[word[1]], clause, word.index); // "-ish" makes it hedged
    if (!dec && !num && !word) for (const [re, v] of AGE_WORDS) { const m = clause.match(re); if (m) { add('age', v, clause, m.index); break; } }

    // hair colour / style: words in a window around "hair"
    const hm = clause.match(/\bhair\b/);
    if (hm) {
      const words = clause.split(/\s+/);
      const hi = words.findIndex(w => /^hair\b/.test(w));
      const window = [...words.slice(Math.max(0, hi - 7), hi), ...words.slice(hi + 1, hi + 6)].map(w => w.replace(/[^a-z-]/g, ''));
      const pos = w => clause.search(new RegExp('\\b' + w));
      const colorParts = window.map(w => w.replace(/-?ish$/, ''));
      for (let i = 0; i < colorParts.length; i++) {
        const w = colorParts[i];
        if (!COLORS[w]) continue;
        const nextHue = COLORS[colorParts[i + 1]];
        if ((w === 'dark' || w === 'light') && nextHue && nextHue !== 'dark' && nextHue !== 'light') { // "light brown" is one colour
          add('hair_color', w + ' ' + nextHue, clause, pos(w), { len: 2 }); i++; continue;
        }
        add('hair_color', COLORS[w], clause, pos(w));
      }
      for (const w of window) if (HAIR_STYLE[w]) add('hair', HAIR_STYLE[w], clause, pos(w));
    } else {
      for (const [w, v] of [['blonde', 'blonde'], ['blond', 'blonde'], ['redhead', 'red'], ['ginger', 'red'], ['brunette', 'brown']]) {
        const i = clause.search(new RegExp(`\\b${w}\\b`));
        if (i >= 0) { add('hair_color', v, clause, i); break; }
      }
    }

    // eyes
    const em = clause.match(/\b(blue|brown|green|hazel|gr[ae]y|dark|light)(?:\s+or\s+(blue|brown|green|hazel|gr[ae]y|dark|light))?\s+eyes\b/);
    if (em) for (const c of [em[1], em[2]].filter(Boolean)) add('eyes', EYE_COLORS[c], clause, em.index);

    // marks with location
    for (const mk of MARKS) {
      const i = clause.search(new RegExp(`\\b${mk}s?\\b`));
      if (i < 0) continue;
      const place = PLACES.find(p => clause.slice(i).includes(p));
      add('marks', place ? `${mk} on ${place}` : mk, clause, i);
    }
  }
  return dedupe(attrs);
}

function dedupe(attrs) {
  const rank = { negated: 3, stated: 2, hedged: 1 };
  const seen = new Map();
  for (const a of attrs) {
    const k = `${a.slot}|${a.value}`;
    const prev = seen.get(k);
    if (!prev || rank[a.status] > rank[prev.status]) seen.set(k, a);
  }
  return [...seen.values()];
}

export function contradictions(attrs) {
  const out = [];
  for (const slot of SINGLE) {
    const stated = [...new Set(attrs.filter(a => a.slot === slot && a.status === 'stated').map(a => a.value))];
    if (slot === 'hair_color') { // "dark brown" is one colour, not a contradiction
      const tone = new Set(['dark', 'light']);
      const hues = stated.filter(v => !tone.has(v));
      if (hues.length > 1) out.push({ slot, values: hues });
      continue;
    }
    if (stated.length > 1) out.push({ slot, values: stated });
  }
  return out;
}

const PHRASE = {
  hair_color: v => `${v} hair`, hair: v => (['bald', 'shaved head', 'buzz cut', 'ponytail', 'braids', 'dreadlocks', 'cornrows', 'afro', 'mullet', 'bun', 'bangs', 'receding hairline'].includes(v) ? v : `${v} hair`),
  eyes: v => `${v} eyes`, complexion: v => `${v} complexion`, face: v => `${v} face`, build: v => `${v} build`,
  age: v => (/\d/.test(v) || /teens/.test(v) ? `aged ${v}` : v), height: v => v, sex: v => (v === 'male' ? 'man' : 'woman'),
  facial_hair: v => v, eyewear: v => v, marks: v => v, headwear: v => `wearing a ${v}`,
};

// Compile attributes into prompts for a text-to-image model.
// Stated -> every variant. Hedged -> one variant per alternative (a small lineup, not one confident face).
// Negated -> negative prompt. Unspecified slots -> reported so the reader knows what the model will invent.
export function compile(text, { maxVariants = 4 } = {}) {
  const attrs = parse(text);
  const stated = attrs.filter(a => a.status === 'stated');
  const hedged = attrs.filter(a => a.status === 'hedged');
  const negated = attrs.filter(a => a.status === 'negated');
  const phrase = a => PHRASE[a.slot](a.value);

  // group hedged attributes by slot: alternatives within a slot, independent across slots
  const groups = new Map();
  for (const a of hedged) {
    if (stated.some(s => s.slot === a.slot && SINGLE.has(a.slot))) continue; // a plain statement wins
    if (!groups.has(a.slot)) groups.set(a.slot, []);
    groups.get(a.slot).push(a);
  }
  // single-valued slots: alternatives; multi-valued slots: present vs absent.
  // Alternatives go last in the product so they vary fastest and survive truncation.
  let combos = [[]];
  const groupOrder = [...groups].sort(([a], [b]) => (SINGLE.has(a) ? 1 : 0) - (SINGLE.has(b) ? 1 : 0));
  for (const [slot, list] of groupOrder) {
    // "a beard or stubble": two hedged values from one "or" clause are alternatives, even in a multi-valued slot
    const alternatives = SINGLE.has(slot) || (list.length > 1 && new Set(list.map(a => a.evidence)).size === 1 && /\bor\b/.test(list[0].evidence));
    const options = alternatives ? list.map(a => [a]) : [list, []];
    const next = [];
    for (const c of combos) for (const o of options) next.push([...c, ...o]);
    combos = next;
  }
  const truncated = combos.length > maxVariants;
  combos = combos.slice(0, maxVariants);

  const order = a => SLOTS.indexOf(a.slot);
  const subject = list => {
    const all = [...stated, ...list].sort((a, b) => order(a) - order(b));
    const of = slot => all.filter(a => a.slot === slot);
    // "tall heavy-build man aged 30s"
    const adj = [...of('height').map(a => a.value), ...of('build').map(a => (a.value === 'medium' ? 'medium-build' : a.value))];
    const noun = of('sex').map(phrase)[0] || 'person';
    const head = [...adj, noun, ...of('age').map(a => (/\d|teens/.test(a.value) ? `aged ${a.value}` : `(${a.value})`))].join(' ');
    // "short curly brown hair" + standalone styles ("ponytail")
    const styles = of('hair').map(phrase), inline = of('hair').filter(a => phrase(a).endsWith(' hair')).map(a => a.value);
    const standalone = styles.filter(p => !p.endsWith(' hair'));
    const colors = of('hair_color').map(a => a.value);
    const hair = inline.length || colors.length ? [`${[...inline, ...colors].join(' ')} hair`] : [];
    const rest = all.filter(a => !['age', 'height', 'build', 'sex', 'hair', 'hair_color'].includes(a.slot)).map(phrase);
    return `pencil sketch, forensic composite style, front-facing head and shoulders, plain background, ${[head, ...hair, ...standalone, ...rest].join(', ')}`;
  };
  const describedSlots = new Set(attrs.map(a => a.slot));
  return {
    attributes: attrs,
    contradictions: contradictions(attrs),
    variants: combos.map(c => ({ prompt: subject(c), assumes: c.map(phrase) })),
    variantsTruncated: truncated,
    negativePrompt: ['color photo', 'text', ...negated.map(phrase)].join(', '),
    unspecified: SLOTS.filter(s => !describedSlots.has(s)),
  };
}

// The words the compiler treats as descriptors (exported for the spell-checker damage test).
export function lexicon() {
  const words = new Set();
  const fromRe = re => (re.source.replace(/\\[bsw]|\(\?<?[!=][^)]*\)/g, ' ').match(/[a-z][a-z' -]{2,}/g) || []).forEach(w => w.split(/[ |]/).forEach(x => x.length > 2 && /^[a-z'-]+$/.test(x) && words.add(x)));
  TERMS.forEach(([re]) => fromRe(re));
  [...Object.keys(COLORS), ...Object.keys(HAIR_STYLE), ...Object.keys(EYE_COLORS), ...MARKS, 'clean-shaven', 'freckled'].forEach(w => words.add(w));
  ['(?<!sun)glasses', 'ie', 'ed', 'was', 'face', 'jaw', 'head', 'hair'].forEach(w => words.delete(w));
  return [...words].filter(w => /^[a-z][a-z'-]+$/.test(w)).sort();
}
