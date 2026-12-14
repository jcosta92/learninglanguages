"""Generate the course's audio: one MP3 per Portuguese and German sentence.

Voices (both CC0, from https://huggingface.co/rhasspy/piper-voices):
  pt  pt_PT-tugão-medium   European Portuguese
  de  de_DE-thorsten-high  German (Germany)

Usage:
  pip install piper-tts==1.9.1        # needs ffmpeg on PATH
  python tools/gen_audio.py --voices /path/to/voice/models [--workers 2]

Only missing files are generated, so re-running after a content change
records just the new or edited sentences. Run `node build.js` afterwards
so the page knows which recordings exist.
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile
import wave
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "static" / "audio"
VOICES = {"pt": "pt_PT-tugão-medium", "de": "de_DE-thorsten-high"}

_voice = {}


def _init(models_dir):
    from piper import PiperVoice  # noqa: imported in each worker

    for lang, name in VOICES.items():
        _voice[lang] = PiperVoice.load(str(Path(models_dir) / f"{name}.onnx"))


def _record(item):
    lang, key, text = item["lang"], item["id"], item.get("say") or item["text"]
    target = OUT / lang / f"{key}.mp3"
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        wav_path = tmp.name
    try:
        with wave.open(wav_path, "wb") as w:
            _voice[lang].synthesize_wav(text, w)
        subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-y", "-i", wav_path,
             "-af", "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,apad=pad_dur=0.12",
             "-ac", "1", "-ar", "22050", "-b:a", "40k", str(target)],
            check=True,
        )
    finally:
        os.unlink(wav_path)
    return key


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--voices", required=True, help="folder with the .onnx and .onnx.json voice files")
    ap.add_argument("--workers", type=int, default=os.cpu_count() or 2)
    ap.add_argument("--limit", type=int, default=0, help="record at most this many (for batching)")
    args = ap.parse_args()

    lines = subprocess.run(["node", str(ROOT / "tools" / "audio_texts.js")], check=True,
                           capture_output=True, text=True).stdout.splitlines()
    items = [json.loads(l) for l in lines]
    for lang in VOICES:
        (OUT / lang).mkdir(parents=True, exist_ok=True)
    todo = [i for i in items if not (OUT / i["lang"] / f"{i['id']}.mp3").exists()]
    if args.limit:
        todo = todo[: args.limit]
    print(f"{len(items)} texts, {len(todo)} to record", flush=True)
    if not todo:
        return
    done = 0
    with ProcessPoolExecutor(max_workers=args.workers, initializer=_init, initargs=(args.voices,)) as ex:
        for _ in ex.map(_record, todo, chunksize=8):
            done += 1
            if done % 200 == 0:
                print(f"  {done}/{len(todo)}", flush=True)
    print(f"recorded {done}", flush=True)


if __name__ == "__main__":
    sys.exit(main())
