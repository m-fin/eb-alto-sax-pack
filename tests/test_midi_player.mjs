import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { formatTime, parseMidi } from '../site/midi-parser.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MIDI_DIR = join(ROOT, 'vol2', 'midi');

function u16(n) {
  return [(n >> 8) & 0xff, n & 0xff];
}

function u32(n) {
  return [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
}

function chunk(id, payload) {
  return [...id].map((c) => c.charCodeAt(0)).concat(u32(payload.length), payload);
}

function header({ format = 0, tracks = 1, division = 480 } = {}) {
  return chunk('MThd', [...u16(format), ...u16(tracks), ...u16(division)]);
}

function vlq(value) {
  const bytes = [value & 0x7f];
  value >>= 7;
  while (value > 0) {
    bytes.unshift((value & 0x7f) | 0x80);
    value >>= 7;
  }
  return bytes;
}

function track(events) {
  const payload = [];
  for (const event of events) payload.push(...event);
  payload.push(0x00, 0xff, 0x2f, 0x00);
  return chunk('MTrk', payload);
}

function midiFile(parts) {
  return Uint8Array.from(parts.flat());
}

describe('formatTime', () => {
  it('formats seconds as m:ss', () => {
    assert.equal(formatTime(0), '0:00');
    assert.equal(formatTime(5.9), '0:05');
    assert.equal(formatTime(65), '1:05');
    assert.equal(formatTime(-3), '0:00');
  });
});

describe('parseMidi synthetic files', () => {
  it('reads running status note-on and note-off pairs', () => {
    const bytes = midiFile([
      header({ format: 0, tracks: 1, division: 480 }),
      track([
        [0x00, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20], // 120 BPM
        [0x00, 0x90, 60, 100],
        [...vlq(480), 60, 0], // running status, zero-velocity note-off
        [...vlq(0), 64, 90],
        [...vlq(240), 0x80, 64, 40],
      ]),
    ]);
    const parsed = parseMidi(bytes);
    assert.equal(parsed.format, 0);
    assert.equal(parsed.notes.length, 2);
    assert.equal(parsed.notes[0].midi, 60);
    assert.equal(parsed.notes[0].velocity, 100);
    assert.ok(Math.abs(parsed.notes[0].startSec - 0) < 1e-9);
    assert.ok(Math.abs(parsed.notes[0].durationSec - 0.5) < 1e-9);
    assert.equal(parsed.notes[1].midi, 64);
    assert.ok(Math.abs(parsed.notes[1].startSec - 0.5) < 1e-9);
    assert.ok(Math.abs(parsed.notes[1].durationSec - 0.25) < 1e-9);
  });

  it('applies tempo changes when converting ticks to seconds', () => {
    const bytes = midiFile([
      header({ format: 1, tracks: 2, division: 480 }),
      track([
        [0x00, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20], // 500000 us, 120 BPM
        [...vlq(480), 0xff, 0x51, 0x03, 0x0f, 0x42, 0x40], // 1_000_000 us, 60 BPM
      ]),
      track([
        [0x00, 0x90, 62, 80],
        [...vlq(960), 0x80, 62, 0],
      ]),
    ]);
    const parsed = parseMidi(bytes);
    assert.equal(parsed.format, 1);
    assert.equal(parsed.notes.length, 1);
    assert.equal(parsed.notes[0].midi, 62);
    // 1 quarter at 120 BPM (0.5s) + 1 quarter at 60 BPM (1.0s)
    assert.ok(Math.abs(parsed.notes[0].durationSec - 1.5) < 1e-9);
    assert.ok(parsed.totalDurationSec >= 1.5 - 1e-9);
  });

  it('treats a zero-velocity note-on as a note-off', () => {
    const bytes = midiFile([
      header({ division: 96 }),
      track([
        [0x00, 0x90, 50, 70],
        [0x60, 0x90, 50, 0],
      ]),
    ]);
    const parsed = parseMidi(bytes);
    assert.equal(parsed.notes.length, 1);
    assert.equal(parsed.notes[0].midi, 50);
    assert.ok(parsed.notes[0].durationSec > 0);
  });

  it('rejects malformed headers', () => {
    assert.throws(() => parseMidi(Uint8Array.from([])), /too short|MThd/);
    assert.throws(() => parseMidi(Uint8Array.from([0x00, 0x01, 0x02, 0x03])), /too short|MThd/);
    const truncated = Uint8Array.from(header());
    assert.throws(() => parseMidi(truncated.subarray(0, 10)), /too short|MThd|header/);
    const badMagic = midiFile([
      chunk('XXXX', [...u16(0), ...u16(1), ...u16(480)]),
      track([[0x00, 0x90, 60, 64], [0x60, 0x80, 60, 0]]),
    ]);
    assert.throws(() => parseMidi(badMagic), /MThd/);
    const format2 = midiFile([
      header({ format: 2, tracks: 1 }),
      track([[0x00, 0x90, 60, 64], [0x60, 0x80, 60, 0]]),
    ]);
    assert.throws(() => parseMidi(format2), /format/);
    const smpte = midiFile([
      header({ division: 0xe250 }),
      track([[0x00, 0x90, 60, 64], [0x60, 0x80, 60, 0]]),
    ]);
    assert.throws(() => parseMidi(smpte), /division/);
  });
});

describe('committed Vol. 2 MIDI files', () => {
  const files = readdirSync(MIDI_DIR).filter((name) => name.endsWith('.mid')).sort();

  it('includes all 40 études', () => {
    assert.equal(files.length, 40);
    assert.equal(files[0], 'etude-01-cinder-grid.mid');
    assert.equal(files[39], 'etude-40-last-exit-east.mid');
  });

  for (const name of files) {
    it(`parses ${name} into concert-pitch notes with positive duration`, () => {
      const parsed = parseMidi(readFileSync(join(MIDI_DIR, name)));
      assert.ok(parsed.notes.length > 0, `${name} has notes`);
      assert.ok(parsed.totalDurationSec > 0, `${name} has a positive duration`);
      let previous = -1;
      for (const note of parsed.notes) {
        assert.ok(note.durationSec > 0, `${name} note duration`);
        assert.ok(note.startSec >= previous - 1e-12, `${name} notes stay sorted`);
        previous = note.startSec;
        // Written main staff is Bb3–F#6; concert pitch is a major 6th lower (MIDI 49–81).
        assert.ok(note.midi >= 49 && note.midi <= 81, `${name} concert pitch ${note.midi}`);
        assert.ok(note.velocity > 0 && note.velocity <= 127);
        assert.ok(note.startSec + note.durationSec <= parsed.totalDurationSec + 1e-6);
      }
    });
  }

  it('opens étude 1 on concert D4', () => {
    const parsed = parseMidi(readFileSync(join(MIDI_DIR, 'etude-01-cinder-grid.mid')));
    assert.equal(parsed.notes[0].midi, 62);
  });
});
