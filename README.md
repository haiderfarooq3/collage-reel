# collage-reel

A free Claude Code skill that turns a true story into a paper collage film: old photos, torn paper, tape and ransom letters
on one wall, with a real 3D camera and a voice that everything lands on.

![the 1904 Olympic marathon, told in paper](docs/collage-reel.gif)

You tell Claude the story. The skill helps it to

- find free pictures in museums and archives, with a credit for every one
- cut people out of old photos, on your own computer
- speak the text and time every word
- build the wall: prints that slap on, letters that drop, a hand that tears a photo open
- render it wide (1920x1080) and tall (1080x1920) from the same story, with subtitles and sound
- check it: no word cut off, no face covered, no picture without a credit, no fact without a source

Everything runs on your computer. No accounts, no API keys, nothing to pay.

Write-up, with the whole 60-second film: https://haiderfarooq.dev/blog/collage-reel-paper-collage-films-in-code

## Try it

After the setup below:

```
node bin/collage-reel.mjs new my-story
node bin/collage-reel.mjs voice my-story
node bin/collage-reel.mjs export my-story my-film
```

That makes the example, a short film about a runner and his street shoes. Then tell Claude Code: *"Use collage-reel to
make a film about ..."*

## Set up

You need [Node](https://nodejs.org) 20 or newer, [ffmpeg](https://ffmpeg.org) and Python 3.10 to 3.13.

```
git clone https://github.com/haiderfarooq3/collage-reel ~/.claude/skills/collage-reel
cd ~/.claude/skills/collage-reel
npm install
npx playwright install chromium
```

**Python part** (cutting out people)

Mac and Linux:

```
python3 -m venv ~/.cache/collage-reel/venv
~/.cache/collage-reel/venv/bin/pip install pillow numpy onnxruntime
```

Windows (PowerShell):

```
python -m venv "$HOME\.cache\collage-reel\venv"
& "$HOME\.cache\collage-reel\venv\Scripts\pip" install pillow numpy onnxruntime
```

**Voice** (Phonon): this installs the narrator once, free, about 100 MB with its model. It needs Python 3.9 or newer.

```
node bin/collage-reel.mjs voice --setup
```

Optional, for the older Kokoro voices and lines that aren't in English: `pip install kokoro-onnx soundfile` in the same venv, and
[kokoro-v1.0.onnx](https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx) (326 MB)
into `~/.cache/kokoro/models` and [voices-v1.0.bin](https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin)
(28 MB) into `~/.cache/kokoro/voices`.

**Word times** (whisper.cpp): put [ggml-base.en.bin](https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin)
(148 MB) into `~/.cache/whisper`. On a Mac, run `brew install whisper-cpp`. On Windows, unzip
[whisper-bin-x64.zip](https://github.com/ggml-org/whisper.cpp/releases/download/v1.9.2/whisper-bin-x64.zip) and copy
everything that is in its `Release` folder into `~/.cache/whisper` too.

Then ask it what is missing:

```
node bin/collage-reel.mjs doctor
```

The first time you cut out a person, it downloads one more model (45 MB).

## The voice

The narrator is [Phonon](https://huggingface.co/gradium/phonon-31m-en), a small open voice model that runs on your own CPU. It reads English only. The model and its voices are Apache 2.0, so you can use them in paid work too.

- `Miles`: drops low and comes back up. For stories, twists, how things work
- `Preston` (the default here): low, steady, clear. For facts, numbers, news, documentary
- `Juniper`: a warm woman's voice. For gentle and personal stories
- `Sterling`: a showman. For old newsreels, ads
- `Micah`: bright and quick. For light, funny videos

Pick one with `--voice Preston`, or put `"voice": "Preston"` at the top of `voice/script.json`. The older Kokoro voices still work: name one (`--voice am_michael`) or add `--engine kokoro`. A script that already names a Kokoro voice keeps it. A line that isn't in English goes to Kokoro too, which reads it with English sounds.

## What is in here

| | |
|---|---|
| `SKILL.md` | what Claude reads: the order of work, the rules for facts and pictures, what makes a film good |
| `docs/story-kit.md` | every piece, move and light a story can use |
| `docs/assets.md` | finding free pictures and cutting them out |
| `examples/` | a small finished piece with pictures, credits and sources |

## Licence

The code is MIT. The pictures in the example are in the public domain or CC0, the fonts are free (OFL and Apache). The
licences are listed in [NOTICE.md](NOTICE.md).

Want one made for your product or channel instead? [Pick a style and say what it's for](https://haiderfarooq.dev/content?style=collage-reel#start). Or ask for [a style of your own](https://haiderfarooq.dev/content?style=own#start), as finished videos or as a skill like this one.
