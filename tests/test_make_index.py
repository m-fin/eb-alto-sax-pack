"""Downloads page structure for the Vol. 2 listen-along MIDI preview player."""
import pathlib
import re
import subprocess
import sys
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))

import make_index  # noqa: E402
import vol2  # noqa: E402


class MakeIndexTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.page = make_index.render()
        cls.disk = (ROOT / 'index.html').read_text(encoding='utf-8')
        cls.catalog = vol2.midi_catalog()

    def test_generated_page_matches_disk(self):
        self.assertEqual(self.disk, self.page)

    def test_make_index_check_passes(self):
        result = subprocess.run(
            [sys.executable, str(ROOT / 'tools' / 'make_index.py'), '--check'],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn('PASS', result.stdout)

    def test_forty_play_buttons_and_download_links(self):
        self.assertEqual(len(self.catalog), 40)
        plays = re.findall(r'<button\b[^>]*class="midi-play[^"]*"[^>]*>', self.page)
        self.assertEqual(len(plays), 40)
        for entry in self.catalog:
            href = entry['path']
            self.assertIn(f'<a href="{href}" download>', self.page)
            self.assertIn(f'data-midi="{href}"', self.page)
            self.assertRegex(
                self.page,
                rf'<button type="button" class="midi-play[^"]*" data-midi="{re.escape(href)}"[^>]*aria-pressed="false"',
            )

    def test_speed_controls_status_and_script(self):
        self.assertIn('role="group" aria-label="Practice speed"', self.page)
        self.assertIn('data-speed="0.5"', self.page)
        self.assertIn('data-speed="0.75"', self.page)
        self.assertIn('data-speed="1"', self.page)
        self.assertIn('id="midi-status"', self.page)
        self.assertIn('aria-live="polite"', self.page)
        self.assertIn('<script type="module" src="site/midi-player.js"></script>', self.page)
        self.assertTrue((ROOT / 'site' / 'midi-player.js').is_file())
        self.assertTrue((ROOT / 'site' / 'midi-parser.js').is_file())
        self.assertIn('button:focus-visible', self.page)

    def test_download_links_remain_without_javascript(self):
        midi_list = re.search(r'<ul class="midi">(.*?)</ul>', self.page, re.S)
        self.assertIsNotNone(midi_list)
        links = re.findall(r'<a href="(vol2/midi/[^"]+\.mid)" download>', midi_list.group(1))
        self.assertEqual(links, [entry['path'] for entry in self.catalog])


if __name__ == '__main__':
    unittest.main()
