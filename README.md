# sketchAI: witness description → honest sketch prompts

[![CI](https://github.com/Siddhantdamre/sketchAI/actions/workflows/ci.yml/badge.svg)](https://github.com/Siddhantdamre/sketchAI/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/demo-GitHub%20Pages-2DA44E)](https://siddhantdamre.github.io/sketchAI/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

sketchAI turns a spoken or typed description of a person ("tall guy, maybe thirty, beard or stubble, no glasses") into prompts for a text-to-image model.

**Headline finding.** The original pipeline ran TextBlob spelling "correction" on the speech transcript before generating. On this repo's 144-word descriptor lexicon, that step **rewrites 32 words**: goatee→gate, blond→blood, mullet→bullet, cornrows→sorrows, beanie→blaine, hijab→hiram, turban→urban. It removed at least one descriptor from **14 of 24** test descriptions. The other script's pyspellchecker step **crashed on 5 of 24** (it joins `None` when a word is unknown). It is also not deterministic: for "stache" three candidates (stacie, stacte, tache) tie on frequency, and which one comes back depends on Python's per-process hash seed, so the same witness statement can produce different prompts on different runs. Reproduce with `python eval/spellcheck_damage.py` → [`docs/results/spellcheck_damage.json`](docs/results/spellcheck_damage.json).

**What replaced it:** a compiler that keeps the witness's uncertainty instead of erasing it.

| the witness says | compiled as |
|---|---|
| "tall man" | **stated**: in every prompt variant |
| "maybe a goatee", "thirty-ish", "I think she had freckles" | **hedged**: varied across prompt variants, drawn dashed in the sketch |
| "brown or black hair", "a beard or stubble" | **alternatives**: one variant each (a small lineup instead of one confident face) |
| "no glasses", "clean-shaven", "wasn't wearing a hat" | **negated**: moved to the negative prompt; the raw pipeline put the words "no glasses" into the positive prompt (10 of 24 test descriptions contain a negation) |
| nothing about eyes | **unspecified**: listed, because the image model will invent it |
| "black hair … his hair was brown" | **contradiction**: flagged before anything is generated |

```text
$ node docs/cli.mjs "Thirty-ish guy with a beard or stubble, wasn't wearing glasses"
  stated   sex: male
  hedged   facial_hair: beard
  hedged   facial_hair: stubble
  hedged   age: 30s
  negated  eyewear: glasses
not described (the image model will invent these): height, build, face, complexion, hair_color, hair, eyes, marks, headwear
variant 1 [assumes: beard]:   pencil sketch, forensic composite style, …, man aged 30s, beard
variant 2 [assumes: stubble]: pencil sketch, forensic composite style, …, man aged 30s, stubble
negative prompt: color photo, text, glasses
```

## Try it

```bash
npm test                                   # 12 tests, no dependencies (Node >= 20)
npm run demo                               # http://localhost:8080: type or speak, see chips, variants, sketch
node docs/cli.mjs "your description"       # the compiler on the command line
npm run eval                               # parser score on the labelled set -> docs/results/parser_eval.json
python main.py --text "..." --dry-run      # Python entry point, prints prompts, loads no models
python main.py --text "..."                # + Stable Diffusion, one image per variant (needs torch, diffusers, GPU recommended)
python main.py                             # + 15 s microphone recording through Whisper
```

The [live demo](https://siddhantdamre.github.io/sketchAI/) runs without keys. It draws a schematic SVG sketch in which hedged features are dashed and undescribed hair is a dotted "?", and it shows both measurements.

## Parser quality (in-sample)

24 hand-written fictional descriptions, 137 labelled attributes ([`bench/descriptions.json`](bench/descriptions.json)): precision **100%**, recall **98.5%**, status correct for **98.5%** of found attributes, and all 10 negations caught. The baseline commit scored 97.0% status accuracy. A pronoun fix ("I couldn't see *his* face" was negating "male") raised it to 98.5%. **These numbers are optimistic:** the same person wrote the parser and the test set. The four remaining misses are listed in [`docs/results/parser_eval.json`](docs/results/parser_eval.json).

## Layout

| path | what |
|---|---|
| `docs/witness.mjs` | the compiler (parse → stated / hedged / negated, contradictions, prompt variants) |
| `docs/sketch.mjs` | schematic SVG renderer |
| `docs/index.html`, `docs/cli.mjs` | demo page and CLI |
| `main.py` | Whisper (or `--text`) → compiler (via Node) → Stable Diffusion with `negative_prompt` |
| `eval/spellcheck_damage.py` | the TextBlob / pyspellchecker measurement |
| `bench/` | labelled descriptions, parser evaluation, lexicon, static server |
| `legacy/` | the earlier prototype scripts, with a note of what was broken in each |

## Limitations

- Rule-based and English-only, with a fixed vocabulary. It misses approximate ages without a unit ("maybe 40"), out-of-lexicon words ("freckled"), and a hedge in one clause that should carry into the next.
- No clothing slot, and deliberately no ethnicity slot. Complexion is matched only when the witness says "skin" or "complexion".
- The SVG is a schematic that makes uncertainty visible. It is not a likeness and must not be used as one.
- `main.py`'s Stable Diffusion path was **not executed** here (no GPU, and PyTorch / diffusers were not installed). `--dry-run` was executed and is checked in CI.
- Composite images of real people can mislead an investigation. The variants exist so that one confident face is never the only output; a human should always review them.

## Security note

A Hugging Face token was committed in this repository's history (commit `8cc04d7`, Feb 2025) and removed from the files in May 2026. It is still in the git history of the public repo. **Revoke it at huggingface.co/settings/tokens** if you have not already. A committed microphone recording (`temp_audio.wav`) is now untracked and git-ignored, but it is also still in history.

## License

MIT
