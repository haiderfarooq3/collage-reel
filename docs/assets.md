# Pictures: find them, credit them, cut them out

Two small tools. `find.mjs` looks through free picture archives and writes the credits for you. `cut.py` cuts a person or a thing out of a photo on your own computer. No accounts, no keys, no cost.

## 1. Find

```
node tools/find.mjs find "marathon runner" --from commons,met --year 1900-1910 --n 24
node tools/find.mjs get 3 --as runner --piece pieces/my-story
node tools/find.mjs credits --piece pieces/my-story
```

`find` searches Wikimedia Commons, the Library of Congress, the Met, the Art Institute of Chicago, the Cleveland Museum of Art and the Wellcome Collection (`--from commons,loc,met,aic,cleveland,wellcome`). It prints a numbered list and makes one contact sheet, so you can look at everything at once.

`get` takes a number from that list or an id like `met:269559`. It saves the scan as `assets/photos/runner.jpg` and adds a line to `assets/credits.json`. Add `--keep-scan` when you want to cut a small figure out of a big photo: the full-size original then goes to `assets/scans`.

`add` is for a scan you downloaded yourself. It asks for the title, the page and the licence, and won't save the picture without them.

The tool asks each archive for one thing a second. When an archive says no (403 or 429), it stops and tells you. The Library of Congress does that quite often. Open the page in your browser, download the file by hand and use `add`.

## 2. What is free to use

The tool only lists pictures that are marked as one of these:

- **Public domain**: the copyright has run out, or there never was one.
- **CC0**: the museum gave the picture away.
- **No known restrictions**: the archive looked and found no owner. Not the same as a promise, and the credit says so.

Everything else is dropped: unclear licences, "fair use", "editorial use", and licences with conditions.

Rule of thumb for the United States: anything published there before 1931 is in the public domain, and one more year is added every January. Many other countries count from the death of the author, usually plus 70 years. If a lot of money depends on it, ask a lawyer.

## 3. Look before you use it

A free picture can still be the wrong one. Open the page of every photo and check three things: is it that person, is it that event, is it that year? Photos of the 1904 and 1908 marathons get mixed up all the time. When the page isn't sure, find a second source or take another photo. When a picture only stands for something (some car, some dog), don't write a caption that says it was *the* car.

## 4. Credit

You don't have to credit public domain pictures. Do it anyway: people trust you more, and you can find the picture again. `node tools/find.mjs credits` prints one line for each picture. Put them in the video description.

## 5. Better not

- people who are alive, and private people of any time when it could hurt their family
- children you can name
- club crests, team logos, brand marks
- photos after 1930, unless the page clearly says they are free
- old captions with insults in them (check newspaper pages before you show them)
- someone's worst moment as a joke

## 6. Cut out

You need Python 3.10 or newer. Set it up once:

```
python -m venv .venv
.venv/Scripts/python -m pip install onnxruntime numpy pillow      (Windows)
.venv/bin/python -m pip install onnxruntime numpy pillow          (Mac, Linux)
```

The first cut downloads the model (45 MB) into your cache folder and checks it. It is MobileSAM, free for commercial use as well (code Apache-2.0, weights MIT).

```
python tools/cut.py assets/photos/start.jpg assets/cut/runner.png --box 820,400,300,760
```

`--box x,y,w,h` is the part of the photo to look at, in pixels. Draw it close around the figure. If the model picks the wrong thing:

| | |
|---|---|
| `--on 950,600` | this spot belongs to it (repeat it as often as you like) |
| `--off 1100,700` | this spot doesn't |
| `--keep 2` | take the second biggest piece, `--keep 0` takes all of them |
| `--holes 0` | leave gaps open, for example between the legs |
| `--poly line.json` | your own scissors, see below |

Next to every cut-out you get a preview in `_look`, once on a light and once on a dark checkerboard. Bad edges show there first.

**Your own scissors.** In a crowd the model can't always tell two white shirts apart. Then you draw the line yourself. The file is a list of points around the figure:

```
[[1297,739],[1320,744],[1337,760]]
```

Or let the model work and only correct it:

```
{ "within": [[...]], "add": [[...]], "remove": [[...]] }
```

`within` is a lasso it has to stay inside, `add` fills in a part it missed, `remove` cuts a part away.

**Many cuts at once.** Put them in `assets/cuts.json` and run `python tools/cut.py --jobs assets/cuts.json`. With `--only runner,car` it does just those.

```
[{ "id": "runner", "photo": "start", "box": [820,400,300,760], "off": [[1100,700]] }]
```

`"scan": true` takes the photo from `assets/scans`. Use it for small figures: twice the pixels make a much better edge.

**What comes out:** a PNG with a see-through background, cropped tight with a small margin, 1600 pixels at most. No white rim. The engine adds the paper edge, the print dots and the shadow, so every piece looks like it comes from the same scissors.

The tool waits until 2 GB of memory are free before it loads the model, so it doesn't slow down whatever else you have open.

## 7. What makes a good cut-out

- The whole figure, feet included. A person who stops at the knees can only stand behind something.
- A clear outline. Raised arms, a hat, a stride.
- At least 800 pixels high if it should fill the screen.
- One light, one dark: a white shirt needs a dark sheet behind it.
- Take a few people from behind and a few half figures too. Crowds need them.
