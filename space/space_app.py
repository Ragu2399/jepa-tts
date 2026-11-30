"""Entry point of the Hugging Face Space.

Fetches the checkpoints from a private model repo, then starts the project's own Gradio app
(app.py, or v10_app.py in the older layout) exactly as you start it on your machine:

    python app.py --ckpt <generator checkpoint> --host 0.0.0.0 --port 7860

Set in the Space settings:
  secret    HF_TOKEN           a read token that can open the weights repo
  variable  JEPA_TTS_WEIGHTS   the private model repo, e.g. "you/jepa-tts-weights"
  variable  JEPA_TTS_FILES     comma-separated paths in that repo, generator first
Without JEPA_TTS_WEIGHTS the app starts in --demo mode (the page works and returns a test tone).
"""
import os
import runpy
import sys
from pathlib import Path

here = Path(__file__).resolve().parent
os.chdir(here)
sys.path.insert(0, str(here))

entry = next((n for n in ("app.py", "v10_app.py") if (here / n).exists()), None)
if entry is None:
    sys.exit("space_app.py: neither app.py nor v10_app.py is in the Space. Upload the project code next to this file.")

args = [entry, "--host", "0.0.0.0", "--port", "7860"]
repo = os.environ.get("JEPA_TTS_WEIGHTS", "").strip()
files = [f.strip() for f in os.environ.get(
    "JEPA_TTS_FILES", "checkpoints/v10_generator/last.pt,checkpoints/v10_encoder/last.pt").split(",") if f.strip()]

if repo:
    from huggingface_hub import hf_hub_download

    for f in files:  # kept at the same relative paths as on the training machine
        print(f"[space] fetching {f} from {repo}", flush=True)
        hf_hub_download(repo, f, token=os.environ.get("HF_TOKEN"), local_dir=str(here))
    args += ["--ckpt", files[0]]
else:
    print("[space] JEPA_TTS_WEIGHTS is not set: starting in demo mode (test tone, no model)", flush=True)
    args.append("--demo")

sys.argv = args
runpy.run_path(str(here / entry), run_name="__main__")
