# Watershed

An atlas of rivers on Conway's topograph. Type any number and hear its rivers played as four-part music for organ or piano, or turn to the silent puzzles.

![Six maps, each in its own pair of colours, with a river running through the middle](docs/maps.png)

Take a formula such as x² − 7y² and put in pairs of whole numbers with no common factor. John Conway found a way to lay all its values out as a map, one tile to a pair, that you can walk around using only addition. Where positive tiles meet negative ones there's a river. If the formula is never zero, the river is a loop, and one lap of it solves Pell's equation.

## Play

```
cd dist
python3 -m http.server 8000
```

Then open `http://localhost:8000`. Opened straight from disk, the page still works, but most browsers won't let it load the recorded organ and piano, so you hear a plainer synthesised sound. It needs WebGL. The font and the sheet music engraver load from the web.

- **Atlas:** every river of any discriminant up to 20,000. Play it, reverse it, swap its hands, change its key, see its sheet music. Four listening lessons are at the bottom.
- **Challenges:** a guide and twelve puzzles, from finding the lowest point of a map to proving that a number isn't on it. Silent.
- **Commissions:** find a number on a random map, or prove that it isn't there. Endless, and silent.

## How a number writes its music

- **Tune:** the numbers along the river, in order. 1 and −1 are the keynote, and bigger numbers lie further out: positive ones above in the top voice, negative ones below in the bass.
- **Key:** the smallest solution of t² − Du² = 4, with u above 0, carries the river once round its loop. Its t is heard as a frequency ratio above D, with whole octaves dropped, and the nearest note is the keynote. Neighbouring discriminants usually land in different keys.
- **Harmony:** the other voices come from a search for the smoothest four-part setting of the whole loop, in the manner of a chorale. They fit the tune; the number doesn't fix them by itself.
- **Struck chords:** the rhythm is a shuffle fixed by the discriminant, the numbers and their places in the river, so a river always plays the same way.
- **Flowing:** a song in phrases over broken chords. Its motif is written by the primes 2, 3, 5, 7 and 11, by whether each one divides the discriminant, or leaves it a square or not (2 goes by the discriminant's remainder modulo 8).

## Build and test

```
python3 build.py        # src/ and snd/ -> dist/
npm install
npm test                # level facts, harmony, sheet music
npm run test:play       # works the real page through its own controls, in jsdom; needs xvfb
```

`node test/dump.js && python3 test/check.py` checks the arithmetic against a separate Python implementation. It needs SymPy.

| File | What it does |
| --- | --- |
| `src/core.js` | Forms, walking, rivers, classes and composition, in exact integers |
| `src/map.js` | The map: a WebGL shader in the Poincaré disc |
| `src/voices.js` | Numbers to notes, the motif, and the four-part harmony |
| `src/arrange.js` | Keys, and the two styles: struck chords and flowing |
| `src/organ.js` | Organ stops, tuning and room |
| `src/audio.js` | Plays the pieces |
| `src/harmony.js` | The chords of the older styles |
| `src/score.js` | Sheet music and MusicXML |
| `src/levels.js` | The guides, puzzles and listening lessons |
| `src/ui.js` | The page itself |
| `snd/` | The organ pipes and the piano recordings |

## Credits

The topograph is from John H. Conway, *The Sensual (Quadratic) Form* (1997). The piano is the upright from [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE), released under CC0. The organ pipes are synthesised. Sheet music is drawn with [VexFlow](https://github.com/vexflow/vexflow), and the typeface is Jost. Those last two aren't included in this repo.

## Copyright

© 2026 ogrimm26. All rights reserved. See [COPYRIGHT.md](COPYRIGHT.md).
