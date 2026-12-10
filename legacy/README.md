# legacy/

Earlier prototype scripts, kept for history. They are not part of the working pipeline (`main.py` + `docs/witness.mjs`).

Known problems found while consolidating (2026-12-10):
- `app.py` calls `speech_to_text.capture_audio`, `text_processing.extract_features` and `generate_sketch.create_sketch`. None of these exist, and there is no `templates/` folder, so it cannot run.
- `generate_sketch.py` imported `StableDiffusionPipeline` from `transformers` (it lives in `diffusers`). Its pyspellchecker step crashed when `correction()` returned `None` (5 of 24 test descriptions, see `docs/results/spellcheck_damage.json`). Both lines have been patched, but the script is still superseded by `main.py`.
- `text_processing.py` and `text_analysis.py` run a CoNLL-03 NER model, which tags people, places and organisations, not facial features, and they run it at import time on placeholder text.
- `image_generator.py` returns a placeholder path and generates nothing.
