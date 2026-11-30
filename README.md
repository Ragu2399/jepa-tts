# JEPA-TTS project page

A short static site for GitHub Pages (two screens of overview, then three animated diagrams: stage 1 training, stage 3 training, inference): `index.html`, `styles.css`, `app.js`, `flows.js`, `config.js`.
No build step and no dependencies apart from web fonts loaded from Google Fonts.

## Before you publish

1. **Audio.** Already in `audio/`: 30 evaluation clips (the page plays 12 of them), straight from the W&B run
   `v10_generator` (24 kHz WAV, 7.4 MB).
2. **Your details.** Edit `config.js`: author, affiliation, the email that receives weight
   requests, and optionally the GitHub repository link.
3. **Slides.** Export the deck as PDF and save it as `slides/jepa-tts.pdf`; the Slides button opens it.
4. **Live demo.** Follow `space/README.md` on the training machine, then put the Space URL in
   `config.js`. The `space/` folder is a deploy kit; you can leave it out of the published site.

Check the redistribution terms of LibriTTS-R, Rasa and IndicVoices-R before publishing: the
reference clips on the page are short excerpts from those corpora and need the attribution their
licences ask for (the Data and credits section names them).

## Publish

Create a repository (for a page at `https://<user>.github.io/jepa-tts/`, name it `jepa-tts`), push
the contents of this folder to the default branch, then turn on Pages under
Settings > Pages > Deploy from a branch > `/ (root)`.

To preview locally, run `python3 -m http.server` in this folder and open `http://localhost:8000`.
Opening `index.html` straight from disk also works.

## Where the numbers come from

W&B project `jepa-tts`, runs `v10_encoder` (b9oybzm7, 240k steps) and `v10_generator`
(41duw24r, 300k steps), read on 2026-11-30. Table values are the mean of the last ten evaluations
(210k to 300k steps). Training curves are in the slide deck.
