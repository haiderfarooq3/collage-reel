// Fourth, in street shoes. A small story to learn from and to copy.
//
// at([wide], [tall]) gives a piece its place in the 16:9 and in the 9:16 film: [x, y, width, turn]. 0, 0 is the middle.
// A moment is a word of the line: 'street' is when the voice says "street", 'street+0.2' is a little later.
// docs/story-kit.md explains every piece, move and light.

// the numbers of the men who started, and the fourteen who finished (Olympedia, race 56131)
const FIELD = [3, 10, 20, 9, 35, 45, 7, 11, 13, 12, 31, 28, 1, 36, 23, 6, 26, 18, 37, 39, 14, 21, 25, 17, 32, 22, 29, 38, 30, 33, 19, 34];
const FINISHED = [20, 7, 12, 3, 26, 22, 17, 39, 35, 6, 21, 36, 30, 28];

// small papers on the wall. No red here: the red is kept for the last scene
const SCRAPS = ['news', 'photo', 'cream', 'ledger', 'kraft', 'photo', 'news', 'grid', 'ink', 'photo', 'news', 'cream'];

export default function ({ scene, at, wide }) {
  // 1. The odd thing comes first: look at his shoes
  scene('shoes', 'l01', { next: 'rip' }, (s) => {
    s.wall({ papers: ['news', 'cream', 'kraft', 'ink', 'news', 'cream'], scraps: SCRAPS });
    const start = s.print('start-line', at([1.6, 0.6, 10, 1.5], [0.3, 4.2, 8.4, 1.5]), { crop: [0.6, 0.45, 1.5], ratio: at(1.6, 1.3), tape: 2 });
    s.mark(start, 'circle', [0.486, 0.447, 0.076, 0.359], { in: 'man-0.1', width: 0.1 }); // him, in the line of runners. 0 to 1 from the top left corner of the photo
    s.cut('carvajal', at([-4.6, -0.4, 3, -2], [-1.6, 0.9, 3.7, -2]), { z: 1.4, lift: 0.36, sway: 1.5 });

    s.label('OLYMPIC MARATHON, 1904', at([0.9, -2.7, 6.2, -1.5], [0.3, 5.5, 5.4, -2]), { in: 'olympic', speed: 34, z: 1.95, leaves: 'street-0.1' });

    // the photo of the race itself, then the camera goes down to the shoes
    const race = s.print('carvajal', at([0.6, 0, 9.6, -1], [0, 2, 8.4, -1]), { in: 'marathon+0.2', crop: [0.42, 0.55, 1.7], ratio: at(1.5, 1.05), tape: 2, z: 1.7 });
    s.mark(race, 'circle', [0.405, 0.655, 0.075, 0.075], { in: 'street', width: 0.08 });
    s.sfx('steps', 'ran', -2);

    const [x, y] = s.spotAt(race, 0.41, 0.6);
    s.cam(0, at([0, 0, 1, 0], [0, 0.8, 1, 0]));
    s.cam('ran', at([-0.8, 0, 1.07, 0.8], [-0.2, 0.8, 1.04, 0.8]), 0.7);
    s.cam('marathon', at([0, 0, 1.02, -0.4], [0, 0.8, 1.01, -0.4]), 0.6);
    s.cam('street-0.1', [x, y, at(2.1, 1.8), -1.5], 0.5);
  });

  // 2. Where and when. A warm light for one scene
  scene('city', 'l02', { next: 'whip', tone: 'amber' }, (s) => {
    s.wall({ papers: ['kraft', 'news', 'cream', 'ink', 'news', 'kraft'], scraps: SCRAPS });
    s.print('fair-cascades', at([-2.3, 0.5, 8.6, -2], [0, 3.8, 8.2, -2]), { in: 0, tape: 2, crop: [0.52, 0.42, 1.12], ratio: 1.4 });
    s.label('ST. LOUIS', at([-2.6, -2.75, 4.2, -2], [-1.4, 0.95, 3.9, -2]), { in: 'louis', speed: 22 });
    s.card('30', at([4.2, 0.9, 3.5, 4], [1.8, -0.2, 3.1, 5]), { in: '1904-0.1', band: 'AUGUST 1904', ratio: 0.86, font: 'Abril Fatface', z: 1.4 });
    s.cam(0, at([-0.7, 0.2, 1.04, 0], [0, 1.1, 1.02, 0]));
    s.cam('1904', at([0.5, 0, 1, 0.5], [0, 0.8, 1, 0.5]), 0.6);
  });

  // 3. One number for every man. All but fourteen fall off the wall
  scene('field', 'l02', { at: 'more', next: 'flash', push: 0.01 }, (s) => {
    s.wall({ papers: ['ink', 'news', 'cream', 'ink', 'news', 'news'], scraps: SCRAPS, front: wide }); // in the tall film nothing may hang in front of the numbers
    s.print('start-line', at([0, 0.1, 14.6, 0.5], [0, 2.2, 9.4, 0.8]), { crop: at([0.45, 0.44, 1.2], [0.36, 0.44, 1.35]), ratio: at(1.75, 0.86) });

    const cols = at(8, 5), stepX = at(1.58, 1.52), stepY = at(1.6, 1.33);
    FIELD.forEach((number, i) => {
      const row = Math.floor(i / cols), lastRow = !wide && row === 6 ? 1.5 : 0, k = (i * 13) % 32;
      const x = ((i % cols) + lastRow - (cols - 1) / 2) * stepX, y = at(2.45, 6.5) - row * stepY;
      const card = s.card(String(number), [x, y, at(1.4, 1.24), s.r.range(-6, 6)], { in: `more+${(k * 0.045).toFixed(2)}`, z: 0.8 + i * 0.004, how: 'letter', db: -9, font: 'Oswald', weight: 700, quiet: k % 3 > 0 });
      if (!FINISHED.includes(number)) card.out(`fourteen+${(((i * 7) % 32) * 0.013).toFixed(3)}`, 'fall');
    });
    s.sfx('gun', 'start');
    s.light('flash', 'start', { power: 0.6 });
    s.sfx('flutter', 'fourteen');

    s.cam(0, at([0, 0, 1, 0], [0, 0.8, 1, 0]));
    s.cam('start', at([0.1, 0.1, 1.05, 0.6], [0, 0.9, 1.01, 0.6]), 0.3);
  });

  // 4. Who he was, and how it ended: a hand tears the picture open
  scene('fourth', 'l03', {}, (s) => {
    s.wall({ papers: ['cream', 'kraft', 'news', 'ink', 'cream', 'news'], scraps: SCRAPS });
    s.cut('carvajal', at([-5, -0.5, 2.75, -2], [-2.55, 2.1, 2.7, -2]), { in: 0.03, side: 'left' });
    const team = s.print('group', at([1.9, -0.1, 8.2, 1.5], [1.25, 2.1, 6.3, 1.5]), { in: 0.2, crop: at([0.3, 0.42, 1.5], [0.26, 0.45, 1.75]), ratio: at(1.45, 0.95), tape: 2 });
    const circle = s.mark(team, 'circle', [0.18, 0.55, 0.15, 0.52], { in: 'carvajal', width: 0.1 });
    circle.out('comes-0.25', 'cut');
    s.label('FÉLIX CARVAJAL', at([1.7, 2.85, 5.8, -1.5], [0.9, 5.75, 4.8, -2]), { in: 'carvajal-0.2', speed: 26 });
    const letter = s.envelope({ to: "WORLD'S FAIR|ST. LOUIS, 1904", mark: 'CUBA' }, at([2.6, -1.6, 4.6, 5], [1.2, 0.2, 4.4, 5]), { in: 'mailman' });
    letter.out('comes-0.25', 'fall');

    // the hand waits a moment, then it tears. Behind the picture is the only red of the film
    s.tearOff(team, 'comes+0.1', { a: 0.17, b: 0.12, hand: 'hand-down', handRot: 80, side: 'right', over: 0.4 });
    s.cut('carvajal-run', at([0.9, -0.6, 2.2, 2], [1.2, 2.35, 2.3, 2]), { in: 'comes+0.2', side: 'right', z: team.z + 0.006, lift: 0.3 });
    s.ransom('4TH', at([4.05, -0.4, 3.7, -3], [0.9, -0.45, 4.6, -3]), { in: 'fourth-0.05', looks: ['cream', 'ink', 'white'] });

    s.cam(0, at([-0.7, 0, 1.03, 0], [-0.1, 0.9, 1.01, 0]));
    s.cam('mailman', at([0.3, 0, 1, 0.4], [0, 0.8, 1, 0.4]), 0.7);
    s.cam('fourth', at([0.6, 0, 1.05, -0.6], [0, 0.9, 1.03, -0.6]), 0.5);
  });
}
