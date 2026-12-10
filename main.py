"""sketchAI: spoken or typed witness description -> sketch variants.

Pipeline: Whisper transcript (or --text) -> witness compiler (docs/witness.mjs, run with Node)
-> one Stable Diffusion image per variant, with negated features in the negative prompt.

The old version ran TextBlob spelling "correction" on the Whisper transcript. That step is
removed: on this repo's own lexicon it rewrites 32 of 144 descriptor words (goatee -> gate,
blond -> blood, mullet -> bullet). See eval/spellcheck_damage.py and docs/results/spellcheck_damage.json.

Usage:
  python main.py --text "tall man, early 30s, short brown hair, goatee, no glasses"
  python main.py --text "..." --dry-run      # print the compiled prompts, load no models
  python main.py                             # record 15 s from the microphone (needs whisper, sounddevice)
"""
import argparse
import json
import pathlib
import shutil
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent


def capture_and_transcribe(seconds=15, samplerate=16000):
    import sounddevice as sd
    import whisper
    from scipy.io.wavfile import write

    model = whisper.load_model("base")
    print(f"Describe the person ({seconds} s)...")
    audio = sd.rec(int(seconds * samplerate), samplerate=samplerate, channels=1, dtype="int16")
    sd.wait()
    path = ROOT / "temp_audio.wav"  # git-ignored: recordings of a voice never belong in the repo
    write(path, samplerate, audio)
    text = model.transcribe(str(path))["text"]
    print(f"Transcript: {text}")
    return text


def compile_description(text):
    node = shutil.which("node")
    if not node:
        sys.exit("Node.js (>= 20) is needed to run the witness compiler (docs/cli.mjs).")
    out = subprocess.run([node, str(ROOT / "docs" / "cli.mjs"), "--json"], input=text,
                         capture_output=True, text=True, check=True, encoding="utf-8")
    return json.loads(out.stdout)


def generate(variants, negative_prompt, outdir, model_id="runwayml/stable-diffusion-v1-5"):
    import torch
    from diffusers import StableDiffusionPipeline

    pipe = StableDiffusionPipeline.from_pretrained(model_id)
    pipe.to("cuda" if torch.cuda.is_available() else "cpu")
    outdir.mkdir(exist_ok=True)
    paths = []
    for i, v in enumerate(variants, 1):
        image = pipe(v["prompt"], negative_prompt=negative_prompt).images[0]
        p = outdir / f"variant_{i}.png"
        image.save(p)
        paths.append(p)
    return paths


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--text", help="description text (skips the microphone)")
    ap.add_argument("--dry-run", action="store_true", help="only print the compiled prompts")
    ap.add_argument("--out", default="generated_sketches", help="output folder for images")
    args = ap.parse_args(argv)

    text = args.text or capture_and_transcribe()
    c = compile_description(text)
    for a in c["attributes"]:
        print(f"  {a['status']:<8} {a['slot']}: {a['value']}")
    if c["contradictions"]:
        print("contradictions:", c["contradictions"])
    print("not described (the model will invent these):", ", ".join(c["unspecified"]) or "none")
    for i, v in enumerate(c["variants"], 1):
        print(f"variant {i}: {v['prompt']}")
    print("negative prompt:", c["negativePrompt"])
    if args.dry_run:
        return c
    for p in generate(c["variants"], c["negativePrompt"], ROOT / args.out):
        print("saved", p)
    return c


if __name__ == "__main__":
    main()
