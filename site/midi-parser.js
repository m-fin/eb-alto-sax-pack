/**
 * Standard MIDI File parser for the downloads-page preview player.
 * Pure functions: no DOM, no Web Audio. Safe to import from Node tests.
 *
 * parseMidi(bytes) -> { format, division, notes, totalDurationSec }
 * notes: [{ startSec, durationSec, midi, velocity }, ...] sorted by startSec
 */

const DEFAULT_TEMPO_US = 500000; // 120 BPM, MIDI default

function asBytes(input) {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) {
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  }
  throw new Error('MIDI data must be an ArrayBuffer or typed array');
}

function u16(data, pos) {
  return (data[pos] << 8) | data[pos + 1];
}

function u32(data, pos) {
  return ((data[pos] << 24) | (data[pos + 1] << 16) | (data[pos + 2] << 8) | data[pos + 3]) >>> 0;
}

function fourCC(data, pos) {
  return String.fromCharCode(data[pos], data[pos + 1], data[pos + 2], data[pos + 3]);
}

function readVarLen(data, pos, end) {
  let value = 0;
  const start = pos;
  while (true) {
    if (pos >= end) throw new Error('truncated variable-length quantity');
    const byte = data[pos++];
    value = (value << 7) | (byte & 0x7f);
    if ((byte & 0x80) === 0) break;
    if (pos - start >= 4) throw new Error('variable-length quantity is too long');
  }
  return { value, pos };
}

function ticksToSeconds(tick, tempos, division) {
  let seconds = 0;
  let lastTick = 0;
  let us = DEFAULT_TEMPO_US;
  for (const tempo of tempos) {
    if (tempo.tick >= tick) break;
    seconds += ((tempo.tick - lastTick) * us) / division / 1e6;
    lastTick = tempo.tick;
    us = tempo.usPerQuarter;
  }
  seconds += ((tick - lastTick) * us) / division / 1e6;
  return seconds;
}

function parseTrack(data, start, end) {
  const events = [];
  let pos = start;
  let tick = 0;
  let running = null;

  while (pos < end) {
    const delta = readVarLen(data, pos, end);
    pos = delta.pos;
    tick += delta.value;
    if (pos >= end) throw new Error('truncated MIDI event');

    let status = data[pos];
    if (status >= 0x80) {
      pos += 1;
      if (status < 0xf0) running = status;
      else running = null;
    } else if (running != null) {
      status = running;
    } else {
      throw new Error('running status used before a channel status byte');
    }

    if (status === 0xff) {
      if (pos >= end) throw new Error('truncated meta event');
      const kind = data[pos++];
      const len = readVarLen(data, pos, end);
      pos = len.pos;
      if (pos + len.value > end) throw new Error('meta event runs past the track');
      const payload = data.subarray(pos, pos + len.value);
      pos += len.value;
      events.push({ tick, type: 'meta', kind, payload });
      if (kind === 0x2f) break;
      continue;
    }

    if (status === 0xf0 || status === 0xf7) {
      const len = readVarLen(data, pos, end);
      pos = len.pos;
      if (pos + len.value > end) throw new Error('sysex event runs past the track');
      pos += len.value;
      events.push({ tick, type: 'sysex' });
      continue;
    }

    if (status >= 0xf0) {
      throw new Error(`unsupported MIDI status 0x${status.toString(16)}`);
    }

    const hi = status & 0xf0;
    const channel = status & 0x0f;
    const needed = hi === 0xc0 || hi === 0xd0 ? 1 : 2;
    if (pos + needed > end) throw new Error('truncated channel event');
    const a = data[pos++];
    const b = needed === 2 ? data[pos++] : 0;
    if (a >= 0x80 || b >= 0x80) throw new Error('channel data byte has the status bit set');

    if (hi === 0x90 && b > 0) {
      events.push({ tick, type: 'on', channel, midi: a, velocity: b });
    } else if (hi === 0x80 || (hi === 0x90 && b === 0)) {
      events.push({ tick, type: 'off', channel, midi: a, velocity: b });
    } else {
      events.push({ tick, type: 'channel', status, a, b });
    }
  }

  if (pos !== end) throw new Error('track length does not match its events');
  return { events, endTick: tick };
}

/**
 * Parse a Standard MIDI File (format 0 or 1) into timed note events.
 * @param {ArrayBuffer|ArrayBufferView} input
 */
export function parseMidi(input) {
  const data = asBytes(input);
  if (data.length < 14) throw new Error('MIDI file is too short for an MThd header');
  if (fourCC(data, 0) !== 'MThd') throw new Error('missing MThd header');

  const headerLen = u32(data, 4);
  if (headerLen < 6) throw new Error('MThd length is too small');
  if (8 + headerLen > data.length) throw new Error('MThd header runs past the end of the file');

  const format = u16(data, 8);
  const ntrks = u16(data, 10);
  const division = u16(data, 12);
  if (format !== 0 && format !== 1) throw new Error(`unsupported MIDI format ${format}`);
  if (ntrks < 1) throw new Error('MIDI file has no tracks');
  if (format === 0 && ntrks !== 1) throw new Error('format 0 MIDI must contain exactly one track');
  if (division === 0 || (division & 0x8000) !== 0) {
    throw new Error(`unsupported MIDI division ${division}`);
  }

  let pos = 8 + headerLen;
  const tracks = [];
  while (tracks.length < ntrks) {
    if (pos + 8 > data.length) throw new Error('missing MTrk chunk');
    const id = fourCC(data, pos);
    const length = u32(data, pos + 4);
    pos += 8;
    if (pos + length > data.length) throw new Error('track chunk runs past the end of the file');
    if (id === 'MTrk') {
      tracks.push(parseTrack(data, pos, pos + length));
    }
    pos += length;
  }

  const tempos = [];
  const rawNotes = [];
  let lastTick = 0;

  for (const track of tracks) {
    lastTick = Math.max(lastTick, track.endTick);
    const pending = new Map();
    for (const event of track.events) {
      if (event.type === 'meta' && event.kind === 0x51) {
        if (event.payload.length !== 3) throw new Error('tempo meta event must be 3 bytes');
        const usPerQuarter = (event.payload[0] << 16) | (event.payload[1] << 8) | event.payload[2];
        if (usPerQuarter <= 0) throw new Error('tempo meta event is zero');
        tempos.push({ tick: event.tick, usPerQuarter });
      } else if (event.type === 'on') {
        const key = `${event.channel}:${event.midi}`;
        const stack = pending.get(key) || [];
        stack.push({ tick: event.tick, velocity: event.velocity, midi: event.midi });
        pending.set(key, stack);
      } else if (event.type === 'off') {
        const key = `${event.channel}:${event.midi}`;
        const stack = pending.get(key);
        if (!stack || stack.length === 0) continue;
        const started = stack.shift();
        rawNotes.push({
          startTick: started.tick,
          endTick: Math.max(event.tick, started.tick),
          midi: started.midi,
          velocity: started.velocity,
        });
      }
    }
    for (const stack of pending.values()) {
      for (const started of stack) {
        rawNotes.push({
          startTick: started.tick,
          endTick: Math.max(track.endTick, started.tick),
          midi: started.midi,
          velocity: started.velocity,
        });
      }
    }
  }

  tempos.sort((a, b) => a.tick - b.tick || a.usPerQuarter - b.usPerQuarter);
  const collapsed = [];
  for (const tempo of tempos) {
    if (collapsed.length && collapsed[collapsed.length - 1].tick === tempo.tick) {
      collapsed[collapsed.length - 1] = tempo;
    } else {
      collapsed.push(tempo);
    }
  }

  const notes = rawNotes.map((note) => {
    const startSec = ticksToSeconds(note.startTick, collapsed, division);
    const endSec = ticksToSeconds(note.endTick, collapsed, division);
    return {
      startSec,
      durationSec: Math.max(0, endSec - startSec),
      midi: note.midi,
      velocity: note.velocity,
    };
  });

  notes.sort((a, b) => a.startSec - b.startSec || a.midi - b.midi || a.durationSec - b.durationSec);

  let totalDurationSec = ticksToSeconds(lastTick, collapsed, division);
  for (const note of notes) {
    totalDurationSec = Math.max(totalDurationSec, note.startSec + note.durationSec);
  }

  return { format, division, notes, totalDurationSec };
}

/** Format seconds as m:ss for the player status line. */
export function formatTime(seconds) {
  const value = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const whole = Math.floor(value + 1e-9);
  const minutes = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}
