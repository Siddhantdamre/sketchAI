// Keyless line-drawing "sketch" from compiled attributes (SVG string).
// It is a schematic, not a likeness. Its point is to make uncertainty visible:
//   stated  -> solid ink      hedged -> dashed orange      negated -> not drawn
//   unspecified hair -> a dotted grey outline with "?" (the image model would invent it)
const INK = '#24292f', HEDGE = '#bf8700', UNK = '#8c959f';
const HAIR_SHADE = { black: '#24292f', dark: '#3d3d3d', brown: '#6f4e37', 'dark brown': '#4a3426', 'light brown': '#a07850', auburn: '#8d3b1f', red: '#b5482a', blonde: '#d9b45a', 'sandy-blonde': '#cfae6e', gray: '#9a9a9a', white: '#d0d0d0', light: '#c9a86a' };

export function renderSketch(compiled, variantIndex = 0) {
  const attrs = compiled.attributes;
  const assumed = new Set((compiled.variants[variantIndex]?.assumes) || []);
  // in a variant, hedged attributes not assumed by it are left out; assumed ones are drawn dashed
  const pick = slot => attrs.filter(a => a.slot === slot && a.status !== 'negated' &&
    (a.status === 'stated' || [...assumed].some(p => p.includes(a.value))));
  const style = a => (a.status === 'hedged' ? `stroke="${HEDGE}" stroke-dasharray="6 4"` : `stroke="${INK}"`);
  const has = (slot, v) => pick(slot).find(a => a.value === v || a.value.startsWith(v));
  const s = [];
  const build = pick('build')[0]?.value, face = pick('face')[0]?.value;
  const rx = face === 'round' || build === 'heavy' ? 78 : face === 'narrow' || build === 'slim' ? 60 : 68;
  const ry = face === 'round' ? 88 : face === 'narrow' ? 102 : 95;
  const cx = 160, cy = 175;

  // shoulders and neck
  s.push(`<path d="M60 380 Q70 300 ${cx - 30} 290 L${cx - 22} 250 M${cx + 22} 250 L${cx + 30} 290 Q250 300 260 380" fill="none" stroke="${INK}" stroke-width="2"/>`);
  // head
  s.push(face === 'square'
    ? `<path d="M${cx - rx} ${cy - 40} Q${cx - rx} ${cy + ry - 10} ${cx - 25} ${cy + ry} L${cx + 25} ${cy + ry} Q${cx + rx} ${cy + ry - 10} ${cx + rx} ${cy - 40} Q${cx + rx} ${cy - ry} ${cx} ${cy - ry} Q${cx - rx} ${cy - ry} ${cx - rx} ${cy - 40}Z" fill="#fff" ${style(pick('face')[0])} stroke-width="2.5"/>`
    : `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#fff" ${pick('face')[0] ? style(pick('face')[0]) : `stroke="${INK}"`} stroke-width="2.5"/>`);
  // ears
  s.push(`<path d="M${cx - rx} ${cy - 5} q-14 4 -6 28 q4 6 8 2 M${cx + rx} ${cy - 5} q14 4 6 28 q-4 6 -8 2" fill="none" stroke="${INK}" stroke-width="2"/>`);

  // hair
  const hairColor = pick('hair_color')[0];
  const shade = hairColor ? HAIR_SHADE[hairColor.value] || INK : 'none';
  const hairAttrs = pick('hair');
  const top = cy - ry;
  const hairStyle = hairColor ? style(hairColor) : hairAttrs[0] ? style(hairAttrs[0]) : `stroke="${UNK}" stroke-dasharray="2 4"`;
  if (has('hair', 'bald') || has('hair', 'shaved head')) {
    s.push(`<path d="M${cx - 30} ${top + 18} q30 -8 60 0" fill="none" stroke="${INK}" stroke-width="1.2" opacity=".5"/>`);
  } else if (!has('headwear', 'balaclava')) {
    const long = has('hair', 'long') || has('hair', 'shoulder-length') || has('hair', 'braids') || has('hair', 'dreadlocks');
    const buzz = has('hair', 'buzz cut');
    const fill = buzz ? `fill="${shade}" fill-opacity=".25"` : `fill="${shade === 'none' ? 'none' : shade}" fill-opacity="${shade === 'none' ? 0 : 0.55}"`;
    const recede = has('hair', 'receding') ? 22 : 0;
    s.push(`<path d="M${cx - rx - 4} ${cy - 10} Q${cx - rx - 6} ${top - 14} ${cx} ${top - 16} Q${cx + rx + 6} ${top - 14} ${cx + rx + 4} ${cy - 10} Q${cx + rx - 10} ${top + 30 + recede} ${cx} ${top + 22 + recede} Q${cx - rx + 10} ${top + 30 + recede} ${cx - rx - 4} ${cy - 10}Z" ${fill} ${hairStyle} stroke-width="2"/>`);
    if (long) s.push(`<path d="M${cx - rx - 4} ${cy - 10} Q${cx - rx - 14} ${cy + 80} ${cx - rx + 4} ${cy + 130} M${cx + rx + 4} ${cy - 10} Q${cx + rx + 14} ${cy + 80} ${cx + rx - 4} ${cy + 130}" fill="none" ${hairStyle} stroke-width="5"/>`);
    if (has('hair', 'curly') || has('hair', 'afro')) for (let i = -3; i <= 3; i++) s.push(`<circle cx="${cx + i * 18}" cy="${top - 6 + Math.abs(i) * 5}" r="9" fill="none" ${hairStyle} stroke-width="1.5"/>`);
    if (has('hair', 'ponytail') || has('hair', 'bun')) s.push(`<circle cx="${cx}" cy="${top - 26}" r="14" fill="${shade === 'none' ? 'none' : shade}" fill-opacity=".55" ${hairStyle} stroke-width="2"/>`);
    if (!hairColor && !hairAttrs.length) s.push(`<text x="${cx}" y="${top + 4}" font-size="22" fill="${UNK}" text-anchor="middle">?</text>`);
  }

  // eyes, eyebrows, nose, mouth
  for (const dx of [-28, 28]) {
    s.push(`<path d="M${cx + dx - 14} ${cy - 8} q14 -10 28 0 q-14 10 -28 0" fill="none" stroke="${INK}" stroke-width="1.8"/>`);
    s.push(`<circle cx="${cx + dx}" cy="${cy - 8}" r="4" fill="${INK}"/>`);
    s.push(`<path d="M${cx + dx - 16} ${cy - 26} q16 -8 32 0" fill="none" stroke="${INK}" stroke-width="2.5"/>`);
  }
  s.push(`<path d="M${cx} ${cy - 2} q-6 26 -10 32 q10 6 20 0" fill="none" stroke="${INK}" stroke-width="1.6"/>`);
  s.push(`<path d="M${cx - 20} ${cy + 52} q20 8 40 0" fill="none" stroke="${INK}" stroke-width="2"/>`);

  // facial hair
  for (const a of pick('facial_hair')) {
    if (a.value === 'beard') s.push(`<path d="M${cx - rx + 6} ${cy + 10} Q${cx - rx + 10} ${cy + ry + 18} ${cx} ${cy + ry + 22} Q${cx + rx - 10} ${cy + ry + 18} ${cx + rx - 6} ${cy + 10}" fill="none" ${style(a)} stroke-width="5"/>`);
    if (a.value === 'goatee') s.push(`<path d="M${cx - 14} ${cy + 62} Q${cx} ${cy + 96} ${cx + 14} ${cy + 62}" fill="none" ${style(a)} stroke-width="5"/>`);
    if (a.value === 'mustache') s.push(`<path d="M${cx - 24} ${cy + 46} Q${cx} ${cy + 34} ${cx + 24} ${cy + 46}" fill="none" ${style(a)} stroke-width="6"/>`);
    if (a.value === 'stubble') for (let i = 0; i < 26; i++) { const t = i / 25, x = cx - 50 + 100 * t, y = cy + 60 + 26 * Math.sin(Math.PI * t); s.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.4" fill="${a.status === 'hedged' ? HEDGE : INK}"/>`); }
    if (a.value === 'sideburns') s.push(`<path d="M${cx - rx + 2} ${cy - 20} v40 M${cx + rx - 2} ${cy - 20} v40" ${style(a)} stroke-width="6"/>`);
  }

  // eyewear
  for (const a of pick('eyewear')) {
    const fill = a.value === 'sunglasses' ? `fill="${INK}" fill-opacity=".8"` : 'fill="none"';
    s.push(`<g ${style(a)} stroke-width="2.5" ${fill}><rect x="${cx - 48}" y="${cy - 22}" width="38" height="26" rx="8"/><rect x="${cx + 10}" y="${cy - 22}" width="38" height="26" rx="8"/><path d="M${cx - 10} ${cy - 12} h20" fill="none"/></g>`);
  }

  // marks
  const at = { 'left cheek': [cx + 40, cy + 25], 'right cheek': [cx - 40, cy + 25], cheek: [cx + 40, cy + 25], forehead: [cx, cy - 55], chin: [cx, cy + 80], neck: [cx + 10, 270], nose: [cx, cy + 15], lip: [cx + 12, cy + 50], eyebrow: [cx - 28, cy - 30], jaw: [cx + 50, cy + 60], temple: [cx + 55, cy - 30], ear: [cx + rx + 8, cy + 10], eye: [cx + 28, cy + 6] };
  for (const a of pick('marks')) {
    const [kind, place] = a.value.split(' on ');
    const [x, y] = at[place] || [cx + 40, cy + 25]; // subject's left = viewer's right
    if (kind === 'scar') s.push(`<path d="M${x - 12} ${y - 10} l24 20 M${x - 6} ${y - 7} l-4 5 M${x + 2} ${y} l-4 5 M${x + 10} ${y + 6} l-4 5" ${style(a)} stroke-width="2"/>`);
    else if (kind === 'tattoo') s.push(`<path d="M${x} ${y - 9} l3 6 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1z" fill="none" ${style(a)} stroke-width="1.8"/>`);
    else if (kind === 'mole' || kind === 'birthmark') s.push(`<circle cx="${x}" cy="${y}" r="${kind === 'mole' ? 3.5 : 8}" fill="${a.status === 'hedged' ? HEDGE : INK}" fill-opacity="${kind === 'mole' ? 1 : .35}"/>`);
    else if (kind === 'freckles') for (const [dx, dy] of [[-40, 18], [-48, 26], [-34, 28], [40, 18], [48, 26], [34, 28], [-6, 12], [6, 12]]) s.push(`<circle cx="${cx + dx}" cy="${cy + dy}" r="1.8" fill="${a.status === 'hedged' ? HEDGE : INK}"/>`);
    else if (kind === 'piercing') s.push(`<circle cx="${x}" cy="${y}" r="4" fill="none" ${style(a)} stroke-width="2"/>`);
    else if (kind === 'wrinkles') s.push(`<path d="M${cx - 30} ${cy - 50} q30 -6 60 0 M${cx - 24} ${cy - 42} q24 -5 48 0 M${cx - 40} ${cy + 30} q-6 14 0 26 M${cx + 40} ${cy + 30} q6 14 0 26" fill="none" ${style(a)} stroke-width="1.2"/>`);
  }

  // headwear
  for (const a of pick('headwear')) {
    if (a.value === 'cap') s.push(`<path d="M${cx - rx - 2} ${top + 38} Q${cx} ${top - 34} ${cx + rx + 2} ${top + 38}Z M${cx + 10} ${top + 38} q60 -6 92 8 q-50 4 -92 4" fill="#eaeef2" ${style(a)} stroke-width="2.5"/>`);
    if (a.value === 'beanie' || a.value === 'hat') s.push(`<path d="M${cx - rx - 4} ${top + 34} Q${cx} ${top - 50} ${cx + rx + 4} ${top + 34}Z" fill="#eaeef2" ${style(a)} stroke-width="2.5"/><path d="M${cx - rx - 6} ${top + 34} h${2 * rx + 12}" ${style(a)} stroke-width="${a.value === 'hat' ? 10 : 6}"/>`);
    if (a.value === 'hood') s.push(`<path d="M${cx - rx - 22} ${cy + 80} Q${cx - rx - 30} ${top - 40} ${cx} ${top - 42} Q${cx + rx + 30} ${top - 40} ${cx + rx + 22} ${cy + 80}" fill="none" ${style(a)} stroke-width="4"/>`);
    if (a.value === 'balaclava') s.push(`<ellipse cx="${cx}" cy="${cy}" rx="${rx + 4}" ry="${ry + 4}" fill="${INK}" fill-opacity=".75" ${style(a)} stroke-width="2.5"/><rect x="${cx - 52}" y="${cy - 24}" width="104" height="32" rx="14" fill="#fff"/>`);
    if (a.value === 'headscarf' || a.value === 'turban') s.push(`<path d="M${cx - rx - 14} ${cy + 60} Q${cx - rx - 20} ${top - 34} ${cx} ${top - 36} Q${cx + rx + 20} ${top - 34} ${cx + rx + 14} ${cy + 60}" fill="#eaeef2" fill-opacity=".6" ${style(a)} stroke-width="3"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 390" width="320" height="390" role="img" aria-label="schematic sketch">${s.join('')}</svg>`;
}
