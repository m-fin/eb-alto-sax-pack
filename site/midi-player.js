/**
 * In-browser listen-along player for the Vol. 2 MIDI files.
 * Progressive enhancement: download links work without this module.
 */
import { parseMidi, formatTime } from './midi-parser.js';

const SPEEDS = [0.5, 0.75, 1];
const LOOKAHEAD_SEC = 0.02;

const state = {
  ctx: null,
  master: null,
  filter: null,
  voices: [],
  cache: new Map(),
  button: null,
  title: '',
  parsed: null,
  speed: 1,
  playId: 0,
  startedAt: 0,
  offsetSec: 0,
  raf: 0,
  playing: false,
};

function $(sel, root = document) {
  return root.querySelector(sel);
}

function $all(sel, root = document) {
  return Array.from(root.querySelectorAll(sel));
}

function statusEl() {
  return document.getElementById('midi-status');
}

function setStatus(text) {
  const el = statusEl();
  if (el) el.textContent = text;
}

function speedLabel(speed) {
  return speed === 0.75 ? '0.75×' : `${speed.toFixed(1)}×`;
}

function midiHz(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

function ensureAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) throw new Error('Web Audio is not available in this browser');
  if (!state.ctx) {
    state.ctx = new AC();
    state.master = state.ctx.createGain();
    state.master.gain.value = 0.16;
    state.filter = state.ctx.createBiquadFilter();
    state.filter.type = 'lowpass';
    state.filter.frequency.value = 2100;
    state.filter.Q.value = 0.7;
    state.filter.connect(state.master);
    state.master.connect(state.ctx.destination);
  }
  return state.ctx;
}

function silenceVoices() {
  const ctx = state.ctx;
  const now = ctx ? ctx.currentTime : 0;
  for (const voice of state.voices) {
    try {
      voice.env.gain.cancelScheduledValues(now);
      voice.env.gain.setTargetAtTime(0.0001, now, 0.012);
      voice.oscA.stop(now + 0.04);
      voice.oscB.stop(now + 0.04);
    } catch {
      // Oscillators already stopped.
    }
  }
  state.voices = [];
}

function scheduleNote(note, when, durationSec) {
  const ctx = state.ctx;
  const t0 = when;
  const hold = Math.max(0.03, durationSec);
  const t1 = t0 + hold;
  const vel = Math.max(0.08, Math.min(1, note.velocity / 127));
  const freq = midiHz(note.midi);

  const oscA = ctx.createOscillator();
  oscA.type = 'sawtooth';
  oscA.frequency.setValueAtTime(freq, t0);

  const oscB = ctx.createOscillator();
  oscB.type = 'triangle';
  oscB.frequency.setValueAtTime(freq, t0);
  oscB.detune.setValueAtTime(-7, t0);

  const mixA = ctx.createGain();
  mixA.gain.value = 0.28;
  const mixB = ctx.createGain();
  mixB.gain.value = 0.62;

  const env = ctx.createGain();
  const peak = 0.72 * vel;
  const sustain = 0.42 * vel;
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.exponentialRampToValueAtTime(peak, t0 + 0.016);
  env.gain.exponentialRampToValueAtTime(Math.max(0.0001, sustain), t0 + 0.07);
  const releaseAt = Math.max(t0 + 0.07, t1);
  env.gain.setValueAtTime(Math.max(0.0001, sustain), releaseAt);
  env.gain.exponentialRampToValueAtTime(0.0001, releaseAt + 0.08);

  oscA.connect(mixA);
  mixA.connect(env);
  oscB.connect(mixB);
  mixB.connect(env);
  env.connect(state.filter);

  oscA.start(t0);
  oscB.start(t0);
  const stopAt = releaseAt + 0.1;
  oscA.stop(stopAt);
  oscB.stop(stopAt);

  state.voices.push({ oscA, oscB, env });
}

function playbackElapsed() {
  if (!state.playing || !state.ctx) return state.offsetSec;
  return state.offsetSec + (state.ctx.currentTime - state.startedAt) * state.speed;
}

function updateStatus() {
  if (!state.playing || !state.parsed) return;
  const total = state.parsed.totalDurationSec;
  const elapsed = Math.min(total, Math.max(0, playbackElapsed()));
  setStatus(
    `Playing ${state.title} · ${formatTime(elapsed)} / ${formatTime(total)} · ${speedLabel(state.speed)}`,
  );
  if (elapsed >= total - 0.02) {
    stopPlayback({ ended: true });
    return;
  }
  state.raf = requestAnimationFrame(updateStatus);
}

function setButtonPlaying(button, playing) {
  if (!button) return;
  const title = button.getAttribute('data-title') || 'étude';
  button.setAttribute('aria-pressed', playing ? 'true' : 'false');
  button.textContent = playing ? 'Stop' : 'Play';
  button.setAttribute('aria-label', `${playing ? 'Stop' : 'Play'} ${title}`);
}

function resetButtons() {
  for (const button of $all('.midi-play')) setButtonPlaying(button, false);
}

function stopPlayback({ ended = false, silent = false } = {}) {
  state.playId += 1;
  state.playing = false;
  if (state.raf) cancelAnimationFrame(state.raf);
  state.raf = 0;
  silenceVoices();
  const title = state.title;
  resetButtons();
  state.button = null;
  state.parsed = null;
  state.offsetSec = 0;
  if (!silent) {
    if (ended && title) setStatus(`Finished ${title} · ${speedLabel(state.speed)}`);
    else setStatus('Stopped. Choose an étude to preview.');
  }
}

function scheduleFrom(parsed, fromSec) {
  const ctx = state.ctx;
  const origin = ctx.currentTime + LOOKAHEAD_SEC;
  state.startedAt = origin;
  state.offsetSec = fromSec;
  for (const note of parsed.notes) {
    const noteEnd = note.startSec + note.durationSec;
    if (noteEnd <= fromSec) continue;
    const start = Math.max(note.startSec, fromSec);
    const when = origin + (start - fromSec) / state.speed;
    const dur = (noteEnd - start) / state.speed;
    scheduleNote(note, when, dur);
  }
}

async function loadMidi(url) {
  if (state.cache.has(url)) return state.cache.get(url);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
  const buffer = await response.arrayBuffer();
  const parsed = parseMidi(buffer);
  if (!parsed.notes.length) throw new Error('MIDI file has no notes');
  state.cache.set(url, parsed);
  return parsed;
}

async function startPlayback(button, fromSec = 0) {
  const url = button.getAttribute('data-midi');
  const title = button.getAttribute('data-title') || url;
  const id = ++state.playId;
  silenceVoices();
  if (state.raf) cancelAnimationFrame(state.raf);
  resetButtons();
  state.playing = false;
  state.button = button;
  state.title = title;
  setButtonPlaying(button, true);
  setStatus(`Loading ${title}…`);

  try {
    const ctx = ensureAudio();
    if (ctx.state === 'suspended') await ctx.resume();
    const parsed = await loadMidi(url);
    if (id !== state.playId) return;
    state.parsed = parsed;
    state.playing = true;
    scheduleFrom(parsed, fromSec);
    updateStatus();
  } catch (err) {
    if (id !== state.playId) return;
    resetButtons();
    state.button = null;
    state.playing = false;
    const message = err && err.message ? err.message : String(err);
    setStatus(`Could not play ${title}: ${message}`);
  }
}

function setSpeed(speed) {
  if (!SPEEDS.includes(speed)) return;
  const previous = state.speed;
  const elapsed = state.playing && state.parsed
    ? Math.min(state.parsed.totalDurationSec, Math.max(0, playbackElapsed()))
    : 0;
  state.speed = speed;
  for (const button of $all('[data-speed]')) {
    const value = Number(button.getAttribute('data-speed'));
    button.setAttribute('aria-pressed', value === speed ? 'true' : 'false');
  }
  if (state.playing && state.parsed && state.button && previous !== speed) {
    silenceVoices();
    scheduleFrom(state.parsed, elapsed);
  } else if (!state.playing) {
    setStatus(`Ready · practice speed ${speedLabel(speed)}`);
  }
}

function onPlayClick(event) {
  const button = event.currentTarget;
  if (state.playing && state.button === button) {
    stopPlayback();
    return;
  }
  startPlayback(button, 0);
}

function bind() {
  const heading = document.getElementById('vol-2-listen-along-midi');
  const section = heading ? heading.closest('section') : null;
  if (!section || !$('.midi-play', section)) return;

  document.documentElement.classList.add('midi-ready');
  setSpeed(1);
  setStatus('Choose an étude to preview.');

  for (const button of $all('.midi-play', section)) {
    button.addEventListener('click', onPlayClick);
  }
  for (const button of $all('[data-speed]', section)) {
    button.addEventListener('click', () => setSpeed(Number(button.getAttribute('data-speed'))));
  }
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state.playing) {
      event.preventDefault();
      stopPlayback();
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bind);
} else {
  bind();
}
