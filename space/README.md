# Live demo on Hugging Face Spaces

GitHub Pages cannot run the model, so the demo runs in a Hugging Face Space and the project page
embeds it. This folder is a kit for the training machine, where the code and checkpoints are.

| File | What it is |
|---|---|
| `deploy_space.py` | Creates a private weights repo and a public Space, uploads checkpoints and code, sets the secret and variables |
| `space_app.py` | The Space's entry point: fetches the checkpoints, then starts your own `app.py` with `--ckpt ... --host 0.0.0.0 --port 7860` |
| `space_card.md` | Becomes the Space's README (Gradio 6.32.0, `app_file: space_app.py`) |
| `requirements-fallback.txt` | Used only if the project has no `requirements.txt` |

## Steps

1. Copy this `space/` folder to the training machine, next to the project.
2. Make two tokens at huggingface.co/settings/tokens: one with write access for the upload, and one
   read-only token for the Space to fetch the weights.
3. From the project root (the folder holding `app.py` and `jepa_tts/`):

       pip install -U huggingface_hub
       hf auth login
       export SPACE_READ_TOKEN=hf_...
       python /path/to/space/deploy_space.py --user <your HF username> --dry_run
       python /path/to/space/deploy_space.py --user <your HF username>

   If your checkpoints are elsewhere, pass `--generator` and `--encoder` (use `--encoder ''` if the
   generator checkpoint needs no separate encoder file).
4. Pick hardware in the Space's Settings. On free CPU the app starts but a 32-step sample will be
   very slow. A dedicated GPU (for example `--hardware t4-small`) works with no code change and is
   billed by the hour; set a sleep time so it stops when idle. ZeroGPU needs a PRO account and one
   code change: `import spaces` and `@spaces.GPU` on the function that runs the model.
5. Watch the Space's build log. When the page loads, put `https://<user>-jepa-tts.hf.space` in the
   site's `config.js` as `hfSpace` and push the site again.

## What to know

- The Space is public, so the code in it is public. Checkpoints stay in the private repo and are
  not downloadable by visitors.
- Leave uploads off (the default). A visitor reads the displayed sentence aloud, which means only
  the person at the microphone can be cloned.
- This kit was tested against a stub `app.py`, not the real project: the wrapper's arguments
  (`--ckpt`, `--host`, `--port`, `--demo`) match the unversioned `app.py`; if your entry file is
  `v10_app.py` with different flags, edit the `args` line in `space_app.py`.
- The Space builds with its own Python and the versions in `requirements.txt`; your machine runs
  Python 3.14, so pin versions if the build fails.
