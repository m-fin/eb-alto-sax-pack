"""Vol. 2 listen-along MIDI: one concert-pitch file per étude, fresh vs the generator."""
import pathlib
import sys
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))

import check_midi  # noqa: E402
import check_range as cr  # noqa: E402
import vol2  # noqa: E402


class CatalogTests(unittest.TestCase):
    def test_forty_deterministic_concert_pitch_sources(self):
        first = vol2.midi_catalog()
        second = vol2.midi_catalog()
        self.assertEqual(len(first), 40)
        self.assertEqual([e['document'] for e in first], [e['document'] for e in second])
        names = [e['filename'] for e in first]
        self.assertEqual(names[0], 'etude-01-cinder-grid.mid')
        self.assertEqual(names[-1], 'etude-40-last-exit-east.mid')
        self.assertEqual(len(set(names)), 40)
        for entry in first:
            self.assertTrue(entry['path'].startswith('vol2/midi/'))
            self.assertIn(r'\transpose c ees,', entry['document'])
            self.assertIn('midiInstrument = "alto sax"', entry['document'])
            self.assertNotIn('alignAboveContext', entry['document'])

    def test_midi_line_is_the_printed_main_staff(self):
        """Ossia staves stay on the page and out of the listen-along line."""
        for spec, entry in zip(vol2.specs(), vol2.midi_catalog()):
            printed = vol2.render_etude(*spec, ossia=True)
            main = [h.midi for h in cr.collect_source('\\score { %s }' % entry['line'])]
            engraved = [
                h.midi for h in cr.collect_source('\\score { %s }' % printed['line']) if not h.ossia
            ]
            self.assertEqual(main, engraved, entry['filename'])
            self.assertEqual(len(main), len(check_midi.onsets_from_line(entry['line'])))

    def test_etude_01_is_written_b4_minus_a_major_sixth(self):
        entry = vol2.midi_catalog()[0]
        written = cr.collect_source('\\score { %s }' % entry['line'])
        concert = cr.collect_source(entry['document'])
        self.assertEqual(written[0].midi, 71)  # written b' = B4
        self.assertEqual(concert[0].midi, written[0].midi - 9)
        self.assertEqual(concert[0].midi, 62)  # concert D4
        self.assertEqual([h.midi for h in concert], [h.midi - 9 for h in written])


class FileTests(unittest.TestCase):
    def test_etude_01_midi_opens_on_concert_d4(self):
        path = ROOT / 'vol2' / 'midi' / 'etude-01-cinder-grid.mid'
        parsed = check_midi.parse_midi(path.read_bytes())
        # Printed first note is b' (written B4, MIDI 71). Alto sounds a major 6th lower.
        self.assertEqual(parsed.notes[0][1], 62)
        self.assertEqual(parsed.tempos, [60_000_000 // 280])
        self.assertEqual(set(parsed.programs), {65})  # GM program 66, alto sax

    def test_committed_files_match_the_generator(self):
        self.assertEqual(check_midi.problems(), [])


if __name__ == '__main__':
    unittest.main()
