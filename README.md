# Tune blocks

Build tunes out of short blocks of notes. Made for a young child on an
iPad: pictures, colours and places carry the meaning, so there is nothing
to read in order to play, and nothing to lose.

The idea comes from Jeanne Bamberger's work on how children make sense of
tunes (*Developing Musical Intuitions*): a tune is made of pieces, pieces
repeat, and a run of pieces can itself become a piece. Music as procedures.
This app is an original take on that idea.

## Playing

- **Every block is a picture of its notes.** Each note is a bar: higher
  notes sit higher, longer notes are longer. Each block has its own colour
  and a shape in its corner, so the same block always looks the same.
- **Tap a block to hear it.** The notes light up as they play.
- **Drag a block into the big tray** (the play line) to use it. A thick
  orange line shows where it will go. Drag a block in the tray to move it;
  drag it out of the tray to take it away, or tap it and tap the red ✕.
  ↩︎ undoes, the bin empties the tray (and ↩︎ brings it back).
- **▶ plays the tray.** The block playing lifts and glows, and the note
  playing turns white.
- **The purple box repeats.** Drag it into the tray, or drop it onto a
  block in the tray to put the box round it. Drag more blocks inside it.
  Tap its number to go ×2 → ×3 → ×4 → ×2; the dots under the number light
  up to show which time round it is playing.
- **The pencil makes a new block.** Tap the coloured bars (low on the left,
  high on the right) to add notes; the two buttons beside them choose short
  or long notes. ↩︎ takes the last note away, ▶ plays it, ✓ keeps it in the
  bottom shelf. The bars are a five-note (pentatonic) scale, so anything
  sounds nice.
- **🎁 turns the whole tray into one block** (a "procedure"). Pick a
  picture for it, and a grown-up can type a name. The new block shows its
  pieces' colours inside it, and can be used like any other block, even
  inside another 🎁 block.

### The tunes

The buttons at the top choose a tune: 🍞 Hot Cross Buns, 🐑 Mary Had a
Little Lamb, ⭐ Twinkle Twinkle, 🔔 Frère Jacques (all old public-domain
folk tunes), or 🎨 for making your own with no tune to match.

For a tune, the strip at the top is the **whole tune**: tap 👂 to hear it.
The middle shelf has its pieces, each once, mixed up. Rebuilding the tune
from them is the first game: which pieces are the same? Which repeat? When
the tray plays exactly the tune, a star appears, and the tune's button keeps
a little star. There is no score and no wrong answer, and the tray can play
anything.

(Twinkle is a nice one for the repeat box: the middle two pieces play
twice. Frère Jacques is all repeats.)

Each tune keeps its own tray, and made blocks are shared by all tunes.
Everything is saved in the browser (localStorage).

## Running it

There is no build step and there are no libraries.

```bash
npm run serve
```

then open http://localhost:8003. Tests (Node 18+):

```bash
npm test
```

On the iPad, open the published page in Safari and choose **Share → Add to
Home Screen** so it opens full screen and works offline. If there's no
sound, check the iPad's silent switch / Control Centre mute: Safari's web
sound follows it.

## Files

- `src/music.js`: the pure logic: note heights, opening up blocks and
  repeat boxes into the notes they play, and editing the play line.
- `src/tunes.js`: the four tunes, cut into pieces.
- `src/draw.js`: the note pictures and corner shapes (SVG).
- `src/sound.js`: Web Audio notes, unlocked on the first touch.
- `src/main.js`: the screen, dragging and tapping, the maker and 🎁.
- `sw.js`: keeps a copy for offline use (network first).
