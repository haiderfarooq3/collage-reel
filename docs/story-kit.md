# The story kit: everything story.js can put on the wall

`story.js` exports one function. It gets `scene`, `at` and `wide`, and builds the scenes in the order they play.

```js
export default function ({ scene, at, wide }) {
  scene('car', 'l01', { next: 'rip' }, (s) => {
    s.wall({ papers: ['news', 'cream', 'ink'] });
    const p = s.print('start-line', at([0, 0.4, 12, -1], [0, 3.9, 8.6, -1]), { tape: 2 });
    s.mark(p, 'circle', [0.33, 0.45, 0.06, 0.37], { in: 'first' });
    s.ransom('CAR', at([3, -2, 5, -2], [1.6, 1, 3.3, -2]), { in: 'car' });
    s.cam(0, [0, 0, 1]); s.cam('first', at([1, 0, 1.6], [0.5, 2, 1.4]), 0.6);
  });
}
```

`scene(name, line, options, build)`: the line is the id of a voice line (`'l01'`), or several (`['l05', 'l06']`). A scene starts with its first line and ends where the next one starts.

## Places and moments

**A place** is `[x, y, width, turn]`. The frame is 16 x 9 units wide or 9 x 16 units tall, `0,0` is the middle, y goes up, turn is in degrees. `at([wide], [tall])` gives a piece its place in each format.

**A moment** is a number (seconds after the scene starts) or a word of the scene's own line. The word always wins, because it moves along when you record the voice again.

| | |
|---|---|
| `'car'` | when "car" is spoken |
| `'car+0.2'`, `'car-0.1'` | a little after or before |
| `'the#2'` | the second "the" |
| `'l06.he'` | the word "he" in line l06 |
| `'end-0.5'` | half a second before the scene ends |

## Every piece takes

| | |
|---|---|
| `in` | when it arrives. Without `in` it is there from the start |
| `how` | how it arrives: `slap` `letter` `slide` `rise` `swing` `drop` `grow` `spin` `stamp` `none` |
| `out: ['word', 'fall']` | when and how it leaves: `fall` `blow` `lens` `slide` `peel` `cut` |
| `side` | `left` `right` `top` `bottom`, for `slide` |
| `z` | how close to the lens (0.7 is on the wall, 2 is well in front of it) |
| `on: piece` | it is glued to that piece and moves with it. Its place is then counted from the middle of that piece |
| `leaves: 'word'` | from here the camera leaves it behind on purpose. Without this the check complains when a word slides off the edge |
| `bleed: true` | may be cut by the edge |
| `bob` `sway` `pace` | small repeated movements |
| `run: { dx, from, to, hop, lean }` | it hops along by `dx` units |
| `quiet: true` | makes no sound |

Every piece can do more later: `piece.move('word', { dx, dy, rot, scale }, seconds)` and `piece.out('word', 'fall')`.

## Pieces

| | |
|---|---|
| `s.print('photo', place, o)` | an old photo print. `crop: [x, y, zoom]` with 0 to 1 from the top left, `ratio` width by height, `tape: 1` or `2`, `pin: true`, `torn: true` or `['bottom']`, `colour: true` keeps its colours, `contrast`, `gamma`, `bright`. A clipping people have to read gets `reads: 'the words on it'`, then the check watches it like every other word |
| `s.cut('person', place, o)` | a cut-out. A list of names plays them one after another, so six photos of a running dog really run. `flip`, `colour`, `lift` |
| `s.ransom('CAR', place, o)` | letters cut from newspapers, one drum hit each. `ON\|FOOT` makes two rows. `each` seconds between letters, `looks` which papers |
| `s.label('ST. LOUIS', place, o)` | a typewriter label that types itself. `type: false` slaps it on, `speed` letters a second |
| `s.card('31', place, o)` | a number card. `band: 'APRIL'` makes it a calendar page |
| `s.stamp('POISON', place, o)` | a rubber stamp |
| `s.news({ headline: 'TOP\|BOTTOM', photo }, place, o)` | a front page. The name of the paper is `masthead` in piece.json. Make one up, never use a real one |
| `s.envelope({ to, mark }, place, o)` | a letter with a postmark |
| `s.torn('kraft', place, o)` | a torn sheet: `cream` `white` `ink` `accent` `kraft` `grey` `grid` `ledger` `news`, or a photo |
| `s.tape()` `s.pin()` `s.string([points])` | tape, a pin, red thread between pins |

## Marks on a photo

Places inside a photo are fractions from its top left corner, so they stay right when you move the print.

- `s.mark(print, 'circle', [x, y, w, h], { in })`, also `line`, `cross`, `arrow`
- `s.route(print, [[x, y], ...], { in, over })` draws a road along points
- `s.spot(print, x, y)` gives that spot counted from the middle of the print, `s.spotAt(...)` its place on the wall, for the camera

## The big moments

| | |
|---|---|
| `s.hole(print, { in, x, y, w, show })` | a hole is torn into the print. `show` is what is behind it: `accent`, a paper, a photo in colour, or `'next'` for the next scene. `cut: 'apple'` tears along the shape of a cut-out |
| `s.tearOff(print, 'word', { a, b, hand, side })` | the print is torn in two, from `a` at the top to `b` at the bottom (0 to 1). One half swings past the lens. With `hand: 'hand-down'` a hand does it |
| `s.hand('hand', place, { in, go, place, pull })` | a hand brings a piece in (`place: piece`) or takes it away (`pull: piece`) |
| `s.shards('photo', place, { in, burst })` | a big picture flies together out of torn shards, holds and bursts |
| `s.crowd(['a', 'b'], place, { in, rows, n })` | rows of cut-out people grow from the bottom edge |
| `s.toss(piece, 'word', [x, y], o)` | something flies through the air |
| `s.confetti('word', [x, y, width], o)` | paper in the air |

## Water

Everything wet is torn paper too, and it moves by itself.

| | |
|---|---|
| `s.sea([x, y, width], o)` | rows of waves, one in front of the other, `y` is the farthest one. `rows`, `gap` between them, `tones` from 0 (deep) to 5 (foam) for each row, `amp` and `wave` for the crests, `flow` in units a second, `in` lets them rise |
| `s.falls([x, y, width], { h, speed })` | a waterfall that starts at `y` and is `h` deep. `in: 'word'` lets it pour down |
| `s.foam([x, y, width], { n, size, hop })` | white paper that boils, for the edge and the foot of a waterfall |
| `s.spray('word', [x, y, width], { n, power })` | shreds fly up from that spot. `burst: true` throws them everywhere, at the lens too |
| `s.burst('word', { power })` | a sheet of water as big as the frame cracks and flies at the lens |
| `s.freeze('word')` | from here on all the water of this scene stands still |

With `clock: 'loop'` in the scene options the water stands at the end of the film where it stood at the start.

## Things that turn

`s.round('skin', [x, y, height, turn], o)` is a barrel, a can or a drum that really turns. The skin is a picture that goes once
around it, and its middle faces the front. The outline is in `shapes` in piece.json. Without one it is a wooden barrel.

| | |
|---|---|
| `.turn('word', 90, 0.6)` | spins it by that many degrees |
| `.pitch('word', 26, 0.4)` | tips its lid towards the camera |
| `.roll('word', [dx, dy], 1.1)` | rolls it along the wall. It turns exactly as far as it travels |

Every piece can take a longer way, with stations:

```js
barrel.path([['start', { x: 3, y: 2, s: 0.4 }], ['brink', { x: 0, y: 1, s: 1, rot: -12 }, 'out'], ['fell', { y: -8 }, 'in']]);
```

A station is a moment and what is true there. `x` `y` `z` are places, `rot` and `h` (height above the wall) are added, `s` is the
size. What a station leaves out stays as it was. The last word says how the piece gets there: `smooth` `in` `out` `inout` `line`.

## Blackboard, blueprint, postcards, your own drawings

| | |
|---|---|
| `s.slate(place, { h, frame })` | a blackboard. `frame` is the width of the wood around it |
| `s.chalk('63', place, { in, over })` | chalk that writes itself. With `on: slate` it hangs on the board |
| `s.erase(chalk, 'word')` | an eraser rubs it out again |
| `s.blueprint(place, { h }, draw)` | blue paper with a grid, and your drawing on it |
| `s.postcard({ photo, greet }, place, o)` | a postcard. `tall: true`, `back: true` for the side with the address. `.flip('word')` turns it over |
| `s.postmark({ top, mid, low }, place, { in })` | a postmark |
| `s.scissors(['blade-a', 'blade-b'], points, 'word', 1)` | two cut-outs of blades cut along a line of points |
| `s.draw(place, { h, write }, draw)` | whatever you draw. `draw(x, w, h, u, t)` gets a canvas, its size in pixels, the progress `u` from 0 to 1 (`write: ['word', 1.2]`) and the seconds since the scene began. `live: true` draws it new twelve times a second |

`says: 'teacher'` on any piece tells the captions to leave that word out, because it already hangs on the wall.

## Light, camera, sound

- `s.light('flash', 'word')` a photographer's flash, `off`, `on`, `dim` with `{ to: 0.6 }`, `day` for days passing, `lamp` with `{ at, to, r }` for one pool of light that travels
- `s.cam('word', [x, y, zoom, turn], seconds)`: from that word the camera goes there. The first one is `s.cam(0, ...)`. On top of that the camera always pushes in slowly, `push: 0.012` in the scene options makes it slower. So a word that just fits at the start of a long scene is cut at its end. A fifth number, `[x, y, zoom, turn, focus]`, is the height above the wall that is sharp
- `s.sfx('gun', 'start', db)`: extra sounds. Prints, letters, tape, tears and stamps already make their own. `node tools/sfx.mjs --demo out.wav` plays all of them
- `s.cue(s.when('then'), 'hush', 0, { dur: 0.5 })` stops the music for a beat. With `wind: 1.1` it runs down over that many seconds first, like a machine that loses its drive

## Scene options

| | |
|---|---|
| `next` | how the next scene comes: `whip`, `rip`, `flash`, `cut`, `['slab', null, 'ink']` (one sheet slaps over everything), `['dive', hole]` (through a hole made with `show: 'next'`), `['door', piece]` (something opens) |
| `next`, made of things | `curtain` (water falls in front of the lens), `tide` (waves rise and sink), `erase` (an eraser rubs the picture out), `['roll', 'skin']` (a barrel rolls over it), `['iris', [x, y], [x, y]]` (closes to a small circle at one place of the frame, opens at another), `flip` (the picture is a card), `['snip', 'blade-a', 'blade-b']` (scissors cut it in two), `slam` (a steel plate drops), `black` (a plain cut without a sound). They are painted over the finished picture, so any scene can follow |
| `bare: true` | empty or dark on purpose. The check then lists the scene instead of failing it |
| `tone` | `warm` `amber` `cold` `grey`. One warm scene in a cool film is stronger than any effect |
| `dark: true` | starts with the light off |
| `at: 'l15.the#2'` | starts on a word in the middle of a line |
| `push` | the slow push-in, 0.022 a second if you say nothing |
| `capY` | height of the captions in the tall film, 0 to 1, or `'auto'` |

`s.wall({ papers, scraps, photos, dense })` fills the room around the subject, so no corner is ever empty. `like: 'car'` builds the same wall as that scene, for a film that loops. Two blurred papers hang close to the lens, bottom left and top right. `front: false` takes them away.

## voice/script.json

```json
{ "voice": "Preston", "speed": 1.15, "lead": 0.3, "tail": 1.1,
  "lines": [ { "id": "l01", "text": "What the captions show.", "say": "The same, spelled the way a name sounds.", "after": 0.3 } ] }
```

`voice` is a Phonon voice (English only) or a Kokoro one, see "The voice" in SKILL.md. `after` is the pause behind the line. A line can have its own `voice` and `speed`, and `file` for your own recording
(`"file": "me-01.wav"` in the `voice` folder, any name but the id of the line). After every change
run `voice` again: all cues move with the words. `voice <piece> --scratch` speaks with the voice of the computer, to try things out.

## piece.json

| | |
|---|---|
| `name` `title` `seed` `fps` | another seed gives another wall |
| `masthead` `dateline` `headlines` | the made-up newspaper on the wall. Without `headlines` it prints bits of your script |
| `keys` | words that get the red card in the captions |
| `wallPhotos` | which photos may turn up as scraps |
| `tones` | `{ "lorz": { "gamma": 2.1, "contrast": 1.06 } }` for a photo that prints too light or too dark |
| `palette` | `{ "accent": "#b3121b" }` and other colours |
| `only` | one colour for the whole film, like `"#2568a0"`. Everything else on the wall turns grey. Goes with `"tone": "grey"`. The captions are not part of the wall: give `palette` a grey `accent` too |
| `water` | six colours, from deep water to foam |
| `seaPhotos` `fallsPhotos` | photos of real water that are printed into the strips |
| `shapes` | `{ "skin": [[0, 0.22], [0.5, 0.25], [1, 0.14]] }`: the outline of a round thing, height from 0 to 1 and radius as a share of the height |
| `focus` | the height above the wall that is sharp, for every scene |
| `music` | `{ "tune": "cascades", "bpm": 86, "from": 10, "loops": 3 }` or `"none"`. The tunes are in `tools/melodies.mjs`. `over-the-waves` is played by a small organ, and takes `"parts": [{ "at": 0, "bars": [1, 26] }, { "at": 33.7, "bars": [27, 32] }]` to start again at a moment |
| `captions` `capY` `captionPx` `captionFont` `strips` | captions in the tall film. `strips` are the three colours of their paper |
| `maxGap` | how long nothing new may happen, 1.05 s if you say nothing |
| `allow` | words the check should let through |
