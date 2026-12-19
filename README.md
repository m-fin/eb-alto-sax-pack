# E♭ Alto Sax Advanced Practice Pack

A print-ready pack of **advanced** reading material for **E♭ alto saxophone**. Everything is in
**written alto pitch** (written = concert + major 6th) on **US Letter** paper.

It's meant for fast readers. There's a short scale/reference section, then most of the pack is dense
modern-jazz vocabulary, odd-meter etudes, and elite sight-reading pages, followed by public-domain
classical and 1920s studies.

**Start here:** [`eb-alto-sax-practice-pack-COMBINED.pdf`](eb-alto-sax-practice-pack-COMBINED.pdf)
(219 pages, with a cover page, table of contents and PDF bookmarks).

**Browse all downloads:** [`index.html`](index.html) is a single page listing every volume and file, with page
counts, sizes and licenses. It's ready for GitHub Pages: point Pages at the `main` branch root.

## Volume 2: 40 Advanced Modern Jazz Études (new)

**Download:** [`vol2/eb-alto-sax-vol2-modern-jazz-etudes-COMBINED.pdf`](vol2/eb-alto-sax-vol2-modern-jazz-etudes-COMBINED.pdf)
(43 pages: cover and contents, 2 pages of concepts, then 40 one-page études). It's also attached to the
**v2.0** release.

These are 100% original, hard-hitting études for advanced readers, written in a general modern-jazz
idiom:

* long angular 16th-note and triplet lines
* triad-pair and pentatonic superimposition
* intervallic 4ths
* side-slipping and outside-in-and-back
* wide intervals
* tritone and half-step superimposition
* fast thirds-cycle changes
* modern ii–V reharmonization (tritone subs, backdoor, descending ii–V chains)

Feels and meters:

* 14 swing études at 4 = 240–320
* 8 straight-16th études at 4 = 126–152
* 18 odd-meter études in 5/4, 7/8 (2+2+3), 9/8, 11/8 (3+3+3+2) and 7/4

Small ossia staves give optional altissimo versions of some bars. Notes are in written E♭ alto pitch,
and the chord symbols are in the alto key.

The concepts pages explain each device in original prose, with a short example. The études are
generated from those devices over original changes. None of them quotes, transcribes or paraphrases any
recorded solo or composition, and all titles are original. License: **CC0 1.0**.

Sources: `tools/vol2.py` (generator), `vol2/src/vol2-modern-jazz-etudes.ly` (LilyPond),
[`vol2/pdf/vol2-modern-jazz-etudes.pdf`](vol2/pdf/vol2-modern-jazz-etudes.pdf) (42 pages),
`tools/vol2_combine.py` (cover, contents and bookmarks).

## Listen-along MIDI

Each of the 40 Vol. 2 études has a General MIDI file in [`vol2/midi/`](vol2/midi/) so you can hear the
line and the rhythm at the printed tempo before you read it. The downloads page lists every file, from
[`etude-01-cinder-grid.mid`](vol2/midi/etude-01-cinder-grid.mid) through `etude-40-last-exit-east.mid`.
The downloads page also includes an in-browser preview player with practice speed controls (0.5×, 0.75×, 1.0×).

* **Concert pitch.** The PDFs are written for E♭ alto (written = concert + a major 6th). The MIDI files
  are transposed down a major 6th, so they sound at concert pitch on any player. A written B4 is concert
  D4. The instrument is alto sax, General MIDI program 66.
* **Straight eighths.** Swing études are played as even eighth notes at the printed metronome mark. The
  files do not apply a triplet swing feel. Straight-16th and odd-meter études match the rhythm on the page.
* **Main staff only.** Optional altissimo ossia staves are left out, so each file is the line on the main staff.
* **License.** The files are the same original études, dedicated to the public domain under **CC0 1.0**.

Rebuild just the MIDI (this does not rewrite the PDFs):

```bash
python3 tools/vol2.py --midi
```

## Volume 1: what's inside

| File | Pages | What it is | License |
|---|---:|---|---|
| `pdf/01-ref-major-scales-arpeggios.pdf` | 4 | 12 major scales, maj7 arpeggios, broken 3rds over the full range (low B♭ to high F♯) | CC0 |
| `pdf/02-ref-chromatic-symmetric-runs.pdf` | 2 | Chromatic (16ths and sextuplets), diminished and whole-tone runs over the full range | CC0 |
| `pdf/03-blues-scales-12-keys.pdf` | 3 | Full-range blues scales in 12 keys, plus triplet cascades | CC0 |
| `pdf/04-long-tones-overtones.pdf` | 2 | Chromatic pp‹ff›pp long tones; overtone series (partials 2–6) and lip slurs | CC0 |
| `pdf/05-articulation-drills.pdf` | 4 | Slur/tongue patterns, displaced accents, double-tongue bursts at 4 = 152–208 | CC0 |
| `pdf/06-ii-V-I-all-keys.pdf` | 8 | ii–V–I lines in all 12 keys using bebop/enclosure, triad pair, 4ths and superimposition | CC0 |
| `pdf/07-modern-vocabulary-sheets.pdf` | 9 | Triad pairs, intervallic 4ths, pentatonic superimposition, side-slipping and wide intervals in 12 keys | CC0 |
| `pdf/08-modern-jazz-etudes.pdf` | 24 | 24 one-page **Modern Jazz Etudes** over original changes: up swing at 4 = 260–320, plus 5/4, 7/8, 11/8, 7/4, 9/8 and 5/8 grooves | CC0 |
| `pdf/09-elite-sight-reading-etudes.pdf` | 60 | 60 one-page **Elite Sight-Reading Etudes**: the meter changes almost every bar (up to 13/16), with 5- and 7-tuplets, 32nds, key changes mid-piece, detailed articulations and dynamics, and optional altissimo ossias | CC0 |
| `pdf/pd-bach-bwv1013-alto.pdf` | 6 | J. S. Bach, Partita in A minor BWV 1013 (flute), transposed for alto: written F♯ minor | PD (+ CC0 transposition) |
| `pdf/pd-bach-cello-suite-1-bwv1007-alto.pdf` | 6 | J. S. Bach, Cello Suite No. 1, for alto: written E major | PD (+ CC0 transposition) |
| `pdf/pd-bach-cello-suite-3-bwv1009-alto.pdf` | 8 | J. S. Bach, Cello Suite No. 3, for alto: written A major | PD (+ CC0 transposition) |
| `pd-scans/pd-ferling-48-studies-op31-spehr-1837.pdf` | 24 | Ferling, 48 Studies Op. 31, from the 1837 edition (read as written) | PD |
| `pd-scans/pd-ferling-18-studies-op12-spehr-c1830.pdf` | 14 | Ferling, 18 Studies Op. 12, from the c. 1830 edition | PD |
| `pd-scans/pd-wilkinson-modern-rhythmic-studies-rubank-1927.pdf` | 25 | C. E. Wilkinson, *Modern Rhythmic Studies for Saxophone* (Rubank, 1927) | PD in the US |
| `pd-scans/pd-dorsey-100-hot-breaks-eb-alto-robbins-1926.pdf` | 19 | Jimmy Dorsey, *100 Hot Breaks for E♭ Alto Saxophone* (Robbins, 1926) | PD in the US |
| `pd-scans/pd-deville-universal-method-saxophone-fischer-1908.pdf` | 322 | P. De Ville, *Universal Method for the Saxophone* (Carl Fischer, 1908/1911). A reference method, **not** in the combined PDF | PD |

See [`SOURCES.md`](SOURCES.md) for where each public-domain item came from and why it's public domain.

## Not included, on purpose

There are no copyrighted transcriptions, no modern lead sheets or Real Book material, no modern
copyrighted editions, and no Chris Potter material. The "Modern Jazz Etudes" are original lines built
from general modern-jazz devices (triad pairs, 4ths, side-slipping, superimposition, odd meters). They
don't quote, transcribe or paraphrase any recorded solo or composition.

## How to print

* Print the combined PDF, or any single file, at **100% / "Actual size"** on US Letter. Every page in
  the combined PDF is already letter size, with the scans scaled to fit.
* Use duplex (double-sided) if you like. Each original etude is exactly one page.
* The tempo markings on the original etudes (♪ = 240–352, 4 = 260–320) are **targets**. Read each one
  at half speed first.
* Ossia staves (small staves above the main one) are **optional altissimo** versions of a bar.
* The Ferling studies are oboe originals. Alto players read them exactly as written (standard practice).

## How to rebuild

You need [LilyPond 2.24](https://lilypond.org) and Python 3 with `pypdf` and `reportlab`.

```bash
./build.sh
```

* `tools/ref.py` builds the reference pages, `tools/jazz.py` (with `jazzlib.py`) builds the ii–V–I,
  vocabulary and jazz etude pages, and `tools/sight.py` builds the sight-reading etudes. All of these
  write to `src/*.ly`.
* `src/pd-*.ly` wrap the public-domain Mutopia Project LilyPond sources in `src/mutopia/` and add the
  alto transposition. The Mutopia files in `src/mutopia/` are unmodified.
* `tools/combine.py` builds the cover, table of contents and bookmarks, and writes the combined PDF.
* `tools/vol2.py --midi` writes one concert-pitch MIDI file per Vol. 2 étude to `vol2/midi/`. It does not
  engrave the PDFs.
* `tools/make_index.py` writes `index.html` (the downloads page) from the PDFs and the Vol. 2 MIDI files.
  `--check` fails if it's out of date, a PDF or MIDI file isn't listed, or a page count in this README
  doesn't match its PDF.

**Transposition check.** The written pitches of the Bach arrangements were compared note-for-note
(via MIDI) against the original Mutopia files:

* BWV 1013: every note is the flute pitch − 3 semitones. The alto sounds an octave below the flute.
* BWV 1007/1009: every note is the cello pitch + 21 semitones. The alto sounds an octave above the
  cello. The few notes below low B♭ are raised an octave.

The original material stays within written B♭3–F♯6 on the main staff. Optional ossias and
overtone partials may go higher, up to written C7.

## Checks

CI (`.github/workflows/check.yml`) runs seven checks. None of them need LilyPond.

```bash
python3 tools/make_index.py --check   # index.html and the page counts in this README
python3 tools/check_manifest.py       # every PDF is listed, and pages, sizes and links match
python3 -m unittest discover -s tests -v
python3 tools/check_range.py          # written pitch of every generated .ly file
python3 tools/check_drift.py          # generators reproduce the committed .ly files
python3 tools/check_midi.py           # 40 Vol. 2 MIDI files, concert pitch, fresh vs the generator
node --test tests/test_midi_player.mjs  # SMF parser used by the downloads-page preview player
```

`check_manifest.py` reads every PDF in `pdf/`, `pd-scans/`, `vol2/` and the repository root.
Each one has to be listed in this README and in `index.html`, stated page counts and download
sizes have to match the files, and relative links in both documents have to point at files in
the repo.

`check_range.py` reads `src/0*.ly`, `src/pd-*.ly` and `vol2/src/*.ly`, including the Mutopia
sources those files `\include`. It prints each file's lowest and highest written note. On the main
staff the range is **B♭3–F♯6**. Notes above F♯6 are allowed only in ossia/altissimo staves and in
the overtone-partial exercises (file 04), and only up to written **C7** (`c''''`). Nothing may go
below B♭3, including an ossia. Chord symbols (`ChordNames` / `\chordmode`) are ignored.
A note outside that rule fails the check, with the file, bar and source line. The public-domain
Bach arrangements are checked the same way. Their wrappers raise any written note below low B♭
by an octave before it is engraved.

`check_drift.py` re-runs `tools/ref.py`, `jazz.py`, `sight.py` and `vol2.py` and requires the
LilyPond they would write to match the committed sources byte for byte. The generators seed
Python's `random` module, so the result does not depend on the machine. CI runs the same commands.

`check_midi.py` re-runs the Vol. 2 generator and requires every file in `vol2/midi/` to be a
non-empty, valid MIDI file of the matching étude. There are 40 files, the instrument is alto sax
(General MIDI program 66), the tempo is the printed metronome mark, and the pitches are the main
staff in concert pitch (written pitch minus a major 6th). Swing is straight eighth notes. A stale
file, a file still in written pitch, or a count other than 40 fails the check.

## Contributing

Pull requests are welcome if they keep the pack legally clean:

1. **Original work only**, dedicated to CC0. Or **clearly public-domain** work, where both the composer
   *and* the specific edition or typesetting are public domain in the US (for example, published
   before 1931 with no newer editorial layer, or a Mutopia file marked "Public Domain").
2. Add every public-domain item to `SOURCES.md`, with a source link and your reasoning.
3. Write in E♭ alto written pitch, fit the alto range (or mark it ossia), and use letter paper.
4. Don't add transcriptions of recorded solos, modern lead sheets, or anything you aren't sure about.

## License

The original material in this repository (the exercises and etudes in `pdf/01`–`09` and Vol. 2,
the Vol. 2 listen-along MIDI files, the generator code, and the alto transpositions) is dedicated
to the public domain under **CC0 1.0** (see `LICENSE`). Public-domain works remain public domain.
The CC0 dedication doesn't change their status or claim any rights in them.
