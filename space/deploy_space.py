#!/usr/bin/env python
"""Create the demo Space and the private weights repo. Run it on the training machine, from the
project root (the folder that holds app.py and jepa_tts/):

    pip install -U huggingface_hub
    hf auth login                      # or: huggingface-cli login   (a token with write access)
    export SPACE_READ_TOKEN=hf_...     # a separate READ token; it is stored as the Space's secret
    python deploy_space.py --user <your HF username> --dry_run     # shows what would happen
    python deploy_space.py --user <your HF username>

It makes two repos under your account:
  <user>/jepa-tts-weights   private model repo holding the two checkpoints
  <user>/jepa-tts           public Gradio Space holding the code (no checkpoints, no data)
"""
import argparse
import os
import sys
from pathlib import Path

IGNORE = ["checkpoints/**", "data/**", "wandb/**", "align*/**", "**/__pycache__/**", ".git/**", ".venv/**",
          "*.pt", "*.pth", "*.npy", "*.wav", "*.flac", "*.mp3", "*.zip", "*.parquet", "tests/**"]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--user", required=True, help="your Hugging Face username or organisation")
    ap.add_argument("--space", default="jepa-tts")
    ap.add_argument("--weights", default="jepa-tts-weights")
    ap.add_argument("--generator", default="checkpoints/v10_generator/last.pt")
    ap.add_argument("--encoder", default="checkpoints/v10_encoder/last.pt", help="'' if the generator checkpoint is self-contained")
    ap.add_argument("--hardware", default="", help="e.g. t4-small, or zero-a10g for ZeroGPU; empty = leave on free CPU")
    ap.add_argument("--project", default=".", help="project root")
    ap.add_argument("--dry_run", action="store_true")
    a = ap.parse_args()

    root = Path(a.project).resolve()
    kit = Path(__file__).resolve().parent
    entry = next((n for n in ("app.py", "v10_app.py") if (root / n).exists()), None)
    if entry is None:
        sys.exit(f"No app.py or v10_app.py in {root}. Run this from the project root or pass --project.")
    ckpts = [c for c in (a.generator, a.encoder) if c]
    missing = [c for c in ckpts if not (root / c).exists()]
    if missing:
        sys.exit(f"Checkpoint not found: {missing}. Pass --generator / --encoder with the right paths.")
    token = os.environ.get("SPACE_READ_TOKEN", "")
    if not token and not a.dry_run:
        sys.exit("Set SPACE_READ_TOKEN to a read-only token (huggingface.co/settings/tokens). It becomes the Space secret HF_TOKEN.")

    weights, space = f"{a.user}/{a.weights}", f"{a.user}/{a.space}"
    reqs = root / "requirements.txt"
    print(f"project        {root}  (entry {entry})")
    print(f"weights repo   {weights}  (private)  <- {', '.join(ckpts)}")
    print(f"space          {space}  (public, Gradio)  <- code without {', '.join(IGNORE[:4])} ...")
    print(f"requirements   {'project requirements.txt' if reqs.exists() else 'requirements-fallback.txt (check it)'}")
    print(f"hardware       {a.hardware or 'free CPU (set a GPU in the Space settings)'}")
    if a.dry_run:
        print("dry run: nothing was created."); return

    from huggingface_hub import HfApi
    api = HfApi()
    api.create_repo(weights, repo_type="model", private=True, exist_ok=True)
    for c in ckpts:
        print(f"uploading {c} ...", flush=True)
        api.upload_file(path_or_fileobj=str(root / c), path_in_repo=c, repo_id=weights, repo_type="model")

    api.create_repo(space, repo_type="space", space_sdk="gradio", private=False, exist_ok=True)
    api.upload_folder(folder_path=str(root), repo_id=space, repo_type="space", ignore_patterns=IGNORE + ["README.md"])
    api.upload_file(path_or_fileobj=str(kit / "space_app.py"), path_in_repo="space_app.py", repo_id=space, repo_type="space")
    api.upload_file(path_or_fileobj=str(kit / "space_card.md"), path_in_repo="README.md", repo_id=space, repo_type="space")
    if not reqs.exists():
        api.upload_file(path_or_fileobj=str(kit / "requirements-fallback.txt"), path_in_repo="requirements.txt", repo_id=space, repo_type="space")
    api.add_space_secret(space, "HF_TOKEN", token)
    api.add_space_variable(space, "JEPA_TTS_WEIGHTS", weights)
    api.add_space_variable(space, "JEPA_TTS_FILES", ",".join(ckpts))
    if a.hardware:
        api.request_space_hardware(space, a.hardware)
    print(f"\nSpace:      https://huggingface.co/spaces/{space}")
    print(f"Embed URL:  https://{a.user.lower()}-{a.space.lower()}.hf.space   <- put this in the site's config.js as hfSpace")


if __name__ == "__main__":
    main()
