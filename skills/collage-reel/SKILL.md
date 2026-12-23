---
name: collage-reel
description: >-
  Tell a true story as a paper collage film: old photos, torn paper, tape and ransom letters on one wall, seen by a real
  3D camera, with a voice-over that every piece lands on. Use for history, science, biography, sport, "how it really
  happened" stories, explainers and ads that should look handmade, in 16:9 and 9:16 from the same story. Finds free
  pictures, cuts people out of old photos, records a voice, checks the film for cut-off words, faces, credits and sources,
  and renders mp4 with subtitles. Free and local, no accounts and no API keys.
---

# collage-reel

One wall of paper. Everything the voice says lands on it at the moment it is said: a photo slaps on, a name types itself, a
word drops in letter by letter, a hand tears the picture open and there is what nobody expected. three.js draws it with a
real camera, so close paper is blurred, far paper is not, and every sheet throws a shadow.

`CR` = `node <skill>/bin/collage-reel.mjs`

```
CR doctor                        what is missing, and the line that installs it
CR new <piece>                   copy the example to start from
CR find "marathon runner"        search free picture archives. Then: CR find get 3 --as runner --piece <piece>
CR cut photo.jpg out.png --box   cut a person or a thing out of a photo (docs/assets.md)
CR voice <piece>                 speaks voice/script.json and times every word
CR sheet <piece> out.jpg         a frame every half second, in order. This is how you look at your work
CR still <piece> 3.2,7.5 out.jpg a few moments, bigger
CR check <piece>                 ends in CHECK: PASS or CHECK: FAIL
CR export <piece> <folder>       checks, renders both formats, writes .srt and a contact sheet, checks the files
```

`sheet`, `still`, `check` and `export` take `--format 16x9`, `9x16` or `both`.

A piece is a folder: `voice/script.json` (what is said), `story.js` (what happens on the wall), `piece.json` (settings),
`assets/` (pictures and their credits) and `sources.md` (where every fact comes from). `docs/story-kit.md` lists
everything `story.js` can do. Read it before you write a story. `docs/assets.md` is about finding and cutting pictures.

## The order that works

1. **Find the story.** One true story with a turn in it. The first line already contains the odd thing ("The first man to
   finish this Olympic marathon took a car."). 45 to 60 seconds, 110 to 150 words, short sentences, present tense.
2. **Check it.** Every line needs two sources that do not copy each other, written down in `sources.md` before you record
   anything. Where sources disagree, say only what they share, or say "the story goes".
3. **Find the pictures.** For every line: what does the viewer see? Prefer the real photo of the real thing. Then cut out
   the people. 25 to 35 pictures for a minute.
4. **Record.** `CR voice` (see "The voice" below). Listen to it once. Names are the usual problem: give the line a `say` with the name spelled the
   way it sounds. The captions keep `text`.
5. **Build the wall**, scene by scene, 3 to 6 seconds each. Cue every piece on a word.
6. **Look.** `CR sheet` in both formats, every half second, at the size of a phone. Fix what you see. Do it again. The
   first look finds ten things, the second five.
7. **Check and export.** `CR check` until it says PASS in both formats, then `CR export`.

## Facts and pictures

- **Numbers, dates and labels in the picture are facts too.** The numbers on the shirts, the date on the calendar and the
  line on the map need a source just like the words.
- **A word next to a person is read as a caption for that person.** "STRANGEST" next to two runners calls the two runners
  strange, even if you meant the race. A name above the wrong runner gives him the wrong name. Go through every pair of
  word and face. The check lists them for you, but only you can judge them.
- **The marker circle goes around the person the line is about**, or stays away from people. When the next line is about
  somebody else, the circle has to be gone (`circle.out('word', 'cut')`).
- **Named means shown.** Everybody the voice names appears in their own photo. No stand-ins. If the sources do not agree on
  who is who in a picture, show both and name neither.
- A photo from another year or place says so on the photo ("THE START IN 1904").
- A picture that only stands for something (some car, some dog) never gets a caption that says it was the real one.
- Never print a real newspaper's name on a made-up front page. Never put a company or a product next to a bad word: tear
  the advertisement so only the neutral line is left.
- Old captions and newspapers can contain insults. Read them before you show them. No jokes about where people come from.
- Only public domain and CC0 pictures. `assets/credits.json` has a title, a page and a licence for each. The check stops a
  film with a picture that has none.

## What makes it good

**Pace.** A new idea every 2 to 2.5 seconds, and inside it something lands, moves or changes the light at least every
second. Never leave a finished picture standing.

**Landing.** Biggest sheet first, then 3 or 4 pieces within 0.7 seconds, each from another side. Letters come from close
to the lens, turned and blurred, one every 0.08 seconds. People slide in and stop dead.

**Big moments.** One or two a minute, not more: a hand that tears a photo open, a hole with something in colour behind it,
the light going out for one word. The hand arrives, waits 0.4 seconds so that everybody understands, then tears.

**Colour.** The wall is cream, black, kraft and newsprint. Keep one full-colour thing for the whole film (the apple) and one
red surprise (the car behind the torn photo). If red is everywhere, neither works. One warm scene among cool ones does more
than any effect. The other way around works too: a grey film where only one thing has a colour (`only` in piece.json), like the
water in a film about Niagara Falls.

**The next film looks different.** Other papers, other letters, other scene changes, another tune. Take them from the story:
a teacher gets a blackboard, a river gets water, a barrel really rolls.

**Ransom words.** Five to nine in a minute, always the key word of the line: CAR, 4TH, NO, BANNED. Captions leave out words
that already hang on the wall.

**Scene changes.** `whip`, `rip`, `dive`, `slab` and `flash`, or one made of things (an eraser, scissors, a wave, a barrel that
rolls over the picture). Take the one that belongs to the next scene, and never the same one twice in a row.

**Light and quiet.** Stop the music for half a second before the turn. Turn the light off for the darkest word.

**The end.** Build the first wall again (`like: 'car'`), so the film runs in a loop.

**Both formats.** The tall film is not a cropped wide film. Give every piece its own place with `at([wide], [tall])`. In
the tall film the captions run at 74% of the height, so nothing that matters goes below y = -2.6. Frame 0 of the tall film
needs a big face or a big number: people decide in one second.

**The camera keeps pushing in.** A word that just fits when it lands is cut off five seconds later. Leave room, or use a
smaller `push` in long scenes.

**Old photos print too light.** If a white shirt melts into the skin, give that photo a `gamma` of 1.8 to 2.3 under `tones`
in piece.json. Paper white is cream, never pure white.

## What the check looks at, and what it cannot see

It fails a film when a word is cut off for more than 0.3 seconds (words that are part of a photo count too, if you tell it
with `reads`), a caption covers a word or a face, nothing new happens for
more than a second, a corner is empty, a picture has no credit, a fact file is missing, the voice does not match the script,
or a word from the list in `tools/words.mjs` turns up (topics that platforms hold back). For the finished file it checks size, length, black and frozen frames,
loudness and subtitles.

It cannot see these, so look yourself, in the sheet and once in the finished film with the sound on:

- every pair of a word and a face, and every circle
- does the first frame make you want to know more, with the sound off?
- is every name whole and readable at phone size?
- hands with a sleeve, feet on something, no white patches in a cut-out
- would the family of the person in the photo be fine with it?

## Set up

Node 20 or newer, ffmpeg and Python 3.10 to 3.13. Then:

```
git clone https://github.com/haiderfarooq3/collage-reel ~/.claude/skills/collage-reel
cd ~/.claude/skills/collage-reel
npm install
npx playwright install chromium
node bin/collage-reel.mjs doctor
```

`CR voice --setup` installs the narrator once. `doctor` tells you what is still missing. The README has the whole list for Windows and Mac. The voice and the word times
run on your own computer. No keys, no accounts.

Rendering a minute takes about two minutes per format. Do one render at a time.

## The voice

- **The narrator** is Phonon, a small voice model that runs on the CPU and reads English only. The default here is `Preston` at speed 1.15: low and steady, like a documentary, so the pictures do the talking. Others: `Miles` (drops low and comes back up: stories, twists, how things work), `Juniper` (a warm woman's voice: gentle and personal stories), `Sterling` (a showman: old newsreels, ads), `Micah` (bright and quick: light, funny videos). Pick one with `--voice`, or put `"voice": "Juniper"` at the top of `voice/script.json`; a line can have its own `"voice"` and `"speed"`. Phonon reads a year the way people say it (1849 is "eighteen forty-nine"); for a count, write 1,849 with the comma.
- **One line again:** `--only id1` keeps the voice of the lines around it, and `--seed 2` gives another reading. Put `"seed": 2` on that line in `voice/script.json` to keep that reading when the whole script is read again.
- **Kokoro** still reads when a script or `--voice` names a Kokoro voice (`am_michael`, `af_heart`, `bm_george` ...), with `--engine kokoro`, when a line isn't in English (Kokoro then reads it with English sounds), and when Phonon isn't installed.

## Leave out

- Scenes, lines, layouts or a look taken from somebody else's film. Take the craft, tell your own story.
- Photos of living people without a licence, club crests, brand names, music that is not in the public domain.
- Effects because you can. If a piece does not help the line, it is noise.
