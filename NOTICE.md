# Notices

collage-reel is MIT licensed (see LICENSE). Its voice, word-timing, server and check tools come from paper-reel,
twist-toon and other skills by the same author (MIT, Haider Farooq). `tools/voice.mjs` was adapted from the MIT-licensed
animate skill by cth9191 (https://github.com/cth9191/animate), Copyright (c) 2026 cth9191.

## Used, not included

| | licence | what for |
|---|---|---|
| three.js | MIT | draws the wall, installed by `npm install` |
| Playwright | Apache-2.0 | runs Chromium without a window, installed by `npm install` |
| Phonon: phonon-31m-en and its voices by Gradium (https://huggingface.co/gradium/phonon-31m-en, https://huggingface.co/gradium/phonon-voices) | Apache-2.0, the ptts package MIT or Apache-2.0 (https://github.com/gradium-ai/xn-ptts) | the voice. Only this English 31m model: Gradium's other sizes are CC BY-NC |
| Kokoro (kokoro-onnx, Kokoro-82M) | MIT, weights Apache-2.0 | the older voices, optional |
| whisper.cpp | MIT | the time of every word |
| MobileSAM | code Apache-2.0, weights MIT | cutting people out of photos, downloaded on the first cut |
| ONNX Runtime | MIT | runs both models |
| NumPy, Pillow, soundfile | BSD, MIT-CMU, BSD | pictures and sound files |
| ffmpeg | LGPL or GPL, depends on the build | encoding |

## Fonts, included in `engine/fonts/`

Every licence file sits next to the fonts.

- SIL Open Font License 1.1: Abril Fatface, Alfa Slab One, Anton, Bevan, Bowlby One, Cabin Sketch, La Belle Aurore,
  Limelight, Old Standard TT, Oswald, Petit Formal Script, Sancreek, UnifrakturCook
- Apache License 2.0: Permanent Marker, Special Elite, Ultra

## Sound and music

Every sound is made in code. There are no samples and no recordings. The tunes, for a piano or a small organ,
are in `tools/melodies.mjs`, written out note by note from compositions that are in the public domain, with composer and year next to each.

## Pictures in the example

All of them are in the public domain or CC0. Title, author, year, page and licence of each one are in the
`assets/credits.json` of the example, and the facts of the story are in its `sources.md`.
