"""Measure what the original pipeline's "spelling correction" step does to witness descriptions.

main.py runs TextBlob(text).correct() on the transcript; generate_sketch.py runs
pyspellchecker word by word. Both are applied to text that a speech recogniser has
already spelled. This script feeds them (a) every descriptor word the compiler knows
(bench/lexicon.json) and (b) the 24 hand-written descriptions, and records which
descriptor words come out changed.

Usage:  pip install textblob==0.20.1 pyspellchecker==0.9.1   (versions the committed result was made with)
        python eval/spellcheck_damage.py        # writes docs/results/spellcheck_damage.json
"""
import json
import pathlib
import re

from spellchecker import SpellChecker
from textblob import TextBlob

ROOT = pathlib.Path(__file__).resolve().parent.parent
lexicon = json.loads((ROOT / "bench" / "lexicon.json").read_text(encoding="utf-8"))
items = json.loads((ROOT / "bench" / "descriptions.json").read_text(encoding="utf-8"))["items"]
spell = SpellChecker()


def textblob_correct(text):
    return str(TextBlob(text).correct())


def pyspell_correct(text):
    """Exactly the generate_sketch.py logic: correct each whitespace token, join with spaces."""
    words = text.split()
    return " ".join([spell.correction(word) for word in words])  # raises TypeError if any correction is None


def words(text):
    return re.findall(r"[a-z][a-z'-]*", text.lower())


def pyspell_top(word):
    """All candidates spell.correction(word) could return, sorted.

    correction() is max(candidates, key=frequency) over a *set*, so when
    several candidates share the top frequency the winner depends on set
    order, which changes with Python's per-process hash seed. The original
    pipeline therefore gives different corrections on different runs; we
    record every tied candidate instead of whichever one this run picked.
    """
    cands = spell.candidates(word)
    if not cands:
        return []
    strip = spell._remove_diacritics  # same pre-filter correction() applies
    pool = [c for c in cands if strip(c) == strip(word)] or list(cands)
    top = max(spell[c] for c in pool)
    return sorted(c for c in pool if spell[c] == top)


# (a) single descriptor words
changed_tb = {w: textblob_correct(w) for w in lexicon if textblob_correct(w).lower() != w}
changed_ps, none_ps, ties_ps = {}, [], {}
for w in lexicon:
    top = pyspell_top(w)
    if not top:
        none_ps.append(w)
    elif top != [w]:
        changed_ps[w] = top[0] if len(top) == 1 else " | ".join(top)
        if len(top) > 1:
            ties_ps[w] = top

# (b) whole descriptions: which descriptor words present in the input are gone from the output
lex = set(lexicon)
per_desc = []
for it in items:
    src = it["text"]
    tb = textblob_correct(src)
    lost_tb = sorted({w for w in words(src) if w in lex} - set(words(tb)))
    try:
        ps = pyspell_correct(src)
        ps_error = None
        lost_ps = sorted({w for w in words(src) if w in lex} - set(words(ps)))
        if any(len(pyspell_top(t)) > 1 for t in src.split()):
            raise RuntimeError(f"run-dependent tie inside description: {src!r}")
    except TypeError as e:  # spell.correction returned None for some token
        ps, ps_error, lost_ps = None, f"TypeError: {e}", None
    per_desc.append({"text": src, "textblob": tb, "textblob_lost_descriptors": lost_tb,
                     "pyspellchecker": ps, "pyspellchecker_error": ps_error, "pyspellchecker_lost_descriptors": lost_ps})

out = {
    "lexicon_size": len(lexicon),
    "textblob_changed_words": changed_tb,
    "pyspellchecker_changed_words": changed_ps,
    "pyspellchecker_returns_none": none_ps,
    "pyspellchecker_tied_candidates_run_dependent": ties_ps,
    "descriptions": len(items),
    "descriptions_where_textblob_lost_a_descriptor": sum(1 for d in per_desc if d["textblob_lost_descriptors"]),
    "descriptions_where_pyspellchecker_crashed": sum(1 for d in per_desc if d["pyspellchecker_error"]),
    "per_description": per_desc,
}
(ROOT / "docs" / "results" / "spellcheck_damage.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")

print(f"TextBlob.correct() changes {len(changed_tb)}/{len(lexicon)} descriptor words:")
print("  " + ", ".join(f"{k}->{v}" for k, v in sorted(changed_tb.items())))
print(f"pyspellchecker changes {len(changed_ps)} and returns None for {len(none_ps)} descriptor words")
print(f"descriptions where TextBlob removed at least one descriptor: {out['descriptions_where_textblob_lost_a_descriptor']}/{len(items)}")
print(f"descriptions where the generate_sketch.py correction crashes: {out['descriptions_where_pyspellchecker_crashed']}/{len(items)}")
