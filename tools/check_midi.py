"""Vol. 2 listen-along MIDI must match a fresh generator run.

tools/vol2.py describes one concert-pitch MIDI file per étude (LilyPond
\\midi, alto sax, the printed tempo, straight eighths). This check parses
the committed files in vol2/midi/ and requires each one to be a non-empty,
valid Standard MIDI file of that étude: 40 files, GM program 66, the
printed tempo, and the main-staff pitches at the generator's onsets.
Written alto pitch is a major 6th above concert pitch, so the sounding
pitches are the engraved pitches minus 9 semitones.

Like tools/check_drift.py, a second generator run has to match the first.
LilyPond is not required here; regenerating the files is ``python3
tools/vol2.py --midi``.
"""
from __future__ import annotations

import sys
from fractions import Fraction
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))

import check_range  # noqa: E402
import vol2  # noqa: E402

# General MIDI program 66 is alto sax. The file stores the 0-based value.
ALTO_SAX = 65
MAJOR_SIXTH = 9


class MidiError(Exception):
    pass


def _varlen(data, pos):
    value = 0
    start = pos
    while True:
        if pos >= len(data):
            raise MidiError('truncated variable-length number')
        byte = data[pos]
        pos += 1
        value = (value << 7) | (byte & 0x7F)
        if not byte & 0x80:
            break
        if pos - start > 4:
            raise MidiError('variable-length number is too long')
    return value, pos


def parse_midi(data: bytes):
    """Return division, tempo events (microseconds per quarter), programs, and notes.

    notes is (onset_tick, pitch) in note-on order. A zero-velocity note-on
    is a note-off. Running status is honored.
    """
    if len(data) < 14 or data[:4] != b'MThd':
        raise MidiError('missing MThd header')
    hdr = int.from_bytes(data[4:8], 'big')
    if hdr < 6 or 8 + hdr > len(data):
        raise MidiError('bad header length')
    fmt, ntrks, division = int.from_bytes(data[8:10], 'big'), int.from_bytes(data[10:12], 'big'), int.from_bytes(data[12:14], 'big')
    if fmt not in (0, 1):
        raise MidiError(f'unsupported MIDI format {fmt}')
    if division <= 0 or division & 0x8000:
        raise MidiError(f'unsupported division {division}')
    pos = 8 + hdr
    tempos, programs = [], []
    events = []
    for _ in range(ntrks):
        if pos + 8 > len(data) or data[pos:pos + 4] != b'MTrk':
            raise MidiError('missing MTrk')
        length = int.from_bytes(data[pos + 4:pos + 8], 'big')
        pos += 8
        end = pos + length
        if end > len(data):
            raise MidiError('track runs past the end of the file')
        status = None
        tick = 0
        while pos < end:
            delta, pos = _varlen(data, pos)
            tick += delta
            if pos >= end:
                raise MidiError('truncated event')
            byte = data[pos]
            if byte >= 0x80:
                status = byte
                pos += 1
            elif status is None:
                raise MidiError('running status with no previous status')
            if status == 0xFF:
                if pos >= end:
                    raise MidiError('truncated meta event')
                kind = data[pos]
                pos += 1
                ln, pos = _varlen(data, pos)
                if pos + ln > end:
                    raise MidiError('meta event runs past the track')
                payload = data[pos:pos + ln]
                pos += ln
                if kind == 0x51 and len(payload) == 3:
                    tempos.append(int.from_bytes(payload, 'big'))
                continue
            if status in (0xF0, 0xF7):
                ln, pos = _varlen(data, pos)
                if pos + ln > end:
                    raise MidiError('sysex runs past the track')
                pos += ln
                continue
            hi = status & 0xF0
            needed = 1 if hi in (0xC0, 0xD0) else 2
            if pos + needed > end:
                raise MidiError('short MIDI event')
            payload = data[pos:pos + needed]
            pos += needed
            if hi == 0xC0:
                programs.append(payload[0])
            elif hi == 0x90 and payload[1] > 0:
                events.append(('on', tick, payload[0]))
            elif hi in (0x80, 0x90):
                events.append(('off', tick, payload[0]))
        if pos != end:
            raise MidiError('track length does not match its events')
    pending = {}
    notes = []
    for kind, tick, pitch in events:
        if kind == 'on':
            pending.setdefault(pitch, []).append(tick)
        else:
            queue = pending.get(pitch)
            if not queue:
                raise MidiError(f'note-off for pitch {pitch} with no note-on')
            queue.pop(0)
            # Duration is not part of the contract: staccato shortens the
            # sounding length, and the onset still marks the rhythm.
    for kind, tick, pitch in events:
        if kind == 'on':
            notes.append((tick, pitch))
    return type('Midi', (), {
        'division': division, 'tempos': tempos, 'programs': programs, 'notes': notes,
    })()


def _duration(num: str, dots: int) -> Fraction:
    piece = Fraction(1, int(num))
    total = piece
    for _ in range(dots):
        piece /= 2
        total += piece
    return total


def onsets_from_line(line: str, division: int = 384) -> list[int]:
    """Note-on ticks for a main-staff line, using LilyPond's absolute tick grid.

    A moment (fraction of a whole note) becomes ``floor(moment * division * 4)``.
    Tuplets scale the durations inside the following brace. Swing is not applied.
    """
    toks = check_range.tokenize(line, 'line')
    i = 0
    scales = [Fraction(1)]
    moment = Fraction(0)
    onsets = []
    whole = division * 4

    def tick_of(at):
        scaled = at * whole
        return scaled.numerator // scaled.denominator

    while toks[i].kind != 'EOF':
        tok = toks[i]
        i += 1
        if tok.kind == 'COMMAND' and tok.value == 'tuplet':
            num = int(toks[i].value)
            i += 1
            if toks[i].kind != 'SLASH':
                raise MidiError('tuplet is missing its ratio')
            i += 1
            den = int(toks[i].value)
            i += 1
            if toks[i].kind != 'LBRACE':
                raise MidiError('tuplet is missing its brace')
            i += 1
            scales.append(scales[-1] * Fraction(den, num))
            continue
        if tok.kind == 'LBRACE':
            scales.append(scales[-1])
            continue
        if tok.kind == 'RBRACE':
            if len(scales) == 1:
                raise MidiError('unbalanced brace in a MIDI line')
            scales.pop()
            continue
        if tok.kind in ('NOTE', 'REST'):
            if toks[i].kind != 'NUMBER':
                raise MidiError(f'{tok.kind.lower()} is missing a duration')
            num = toks[i].value
            i += 1
            dots = 0
            while toks[i].kind == 'DOT':
                dots += 1
                i += 1
            dur = _duration(num, dots) * scales[-1]
            if tok.kind == 'NOTE':
                onsets.append(tick_of(moment))
            moment += dur
    return onsets


def expected_us(tempo: str) -> int:
    """Microseconds per quarter for a printed mark such as ``4 = 280`` or ``8 = 330``.

    LilyPond stores ``60_000_000 //`` quarter-notes per minute, truncating.
    """
    beat, bpm = tempo.split('=')
    quarters = int(bpm) * 4 // int(beat)
    return 60_000_000 // quarters


def problems(root=None) -> list[str]:
    """Empty when every committed MIDI file matches a fresh generator run."""
    root = Path(root).resolve() if root is not None else ROOT
    errs = []
    try:
        first = vol2.midi_catalog()
        second = vol2.midi_catalog()
    except Exception as exc:
        return [f'Vol. 2 MIDI catalog could not be generated ({exc})']
    if [e['document'] for e in first] != [e['document'] for e in second]:
        errs.append('Vol. 2 MIDI sources are not deterministic across two generator runs')
    if len(first) != 40:
        errs.append(f'generator produced {len(first)} études, expected 40')
    expected = {e['path']: e for e in first}
    if len(expected) != len(first):
        errs.append('generator produced two études with the same MIDI path')
    midi_dir = root / 'vol2' / 'midi'
    if not midi_dir.is_dir():
        errs.append('vol2/midi is missing')
        return errs
    on_disk = sorted(p.relative_to(root).as_posix() for p in midi_dir.glob('*.mid'))
    want = sorted(expected)
    missing = sorted(set(want) - set(on_disk))
    extra = sorted(set(on_disk) - set(want))
    if missing:
        shown = ', '.join(missing[:4])
        suffix = '' if len(missing) <= 4 else f' (+{len(missing) - 4} more)'
        errs.append(f'missing MIDI file(s): {shown}{suffix}')
    if extra:
        errs.append('unexpected MIDI file(s): ' + ', '.join(extra))
    for path in want:
        if path not in set(on_disk):
            continue
        entry = expected[path]
        file = root / path
        if file.stat().st_size <= 0:
            errs.append(f'{path} is empty')
            continue
        try:
            parsed = parse_midi(file.read_bytes())
        except MidiError as exc:
            errs.append(f'{path} is not a valid MIDI file ({exc})')
            continue
        if not parsed.notes:
            errs.append(f'{path} has a MIDI header but no notes')
            continue
        us = expected_us(entry['tempo'])
        if parsed.tempos != [us]:
            errs.append(
                f'{path} tempo is {parsed.tempos}, printed {entry["tempo"].strip()} wants {us} µs per quarter'
            )
        if set(parsed.programs) != {ALTO_SAX}:
            errs.append(f'{path} program changes are {parsed.programs}, want alto sax ({ALTO_SAX})')
        try:
            concert = [h.midi for h in check_range.collect_source(entry['document'])]
            onsets = onsets_from_line(entry['line'], parsed.division)
        except Exception as exc:
            errs.append(f'{path} could not be read back from the generator ({exc})')
            continue
        if len(concert) != len(onsets):
            errs.append(f'{path} generator line has {len(concert)} pitches and {len(onsets)} onsets')
            continue
        wanted = list(zip(onsets, concert))
        got = parsed.notes
        if wanted != got:
            if got and concert and got[0][1] == concert[0] + MAJOR_SIXTH:
                errs.append(f'{path} is written alto pitch; concert pitch is a major 6th lower')
            elif len(wanted) != len(got):
                errs.append(f'{path} has {len(got)} notes, the étude has {len(wanted)}')
            else:
                for index, (left, right) in enumerate(zip(wanted, got)):
                    if left != right:
                        errs.append(
                            f'{path} note {index + 1}: generator wants onset {left[0]} pitch {left[1]}, '
                            f'file has onset {right[0]} pitch {right[1]}'
                        )
                        break
    return errs


def main(argv=None) -> int:
    errs = problems()
    if errs:
        print(f'FAIL Vol. 2 MIDI ({len(errs)}):')
        for err in errs:
            print(' ', err)
        return 1
    print('PASS 40 Vol. 2 MIDI files match the generator (concert pitch, printed tempo, alto sax)')
    return 0


if __name__ == '__main__':
    sys.exit(main())
