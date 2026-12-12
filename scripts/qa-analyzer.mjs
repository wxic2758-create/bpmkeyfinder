// Deterministic cross-tempo / cross-key regression samples, independent of the
// built-in C-major demo. Run with Node 22+ type stripping enabled.
import assert from 'node:assert/strict';
import { measureAudio, parsePcmWav, synthesizeSampleWav } from '../lib/audio-analyzer.ts';

const sampleRate = 22050,
  seconds = 16;
const hz = { C: 261.626, D: 293.665, E: 329.628, F: 349.228, Fs: 369.994, G: 391.995, A: 440 };
function fixture(bpm, notes, timbre) {
  const samples = new Float32Array(sampleRate * seconds),
    beat = 60 / bpm;
  for (let i = 0; i < samples.length; i++) {
    const time = i / sampleRate,
      phase = time % beat;
    let signal = Math.sin(2 * Math.PI * 68 * phase) * Math.exp(-phase * 32) * 0.55;
    for (const note of notes) {
      const f = hz[note];
      signal +=
        (Math.sin(2 * Math.PI * f * time) +
          (timbre === 'bright' ? 0.23 * Math.sin(4 * Math.PI * f * time) : 0)) *
        0.105 *
        (timbre === 'pluck' ? Math.exp(-phase * 6) : 0.8);
    }
    samples[i] = Math.max(-0.99, Math.min(0.99, signal));
  }
  return { sampleRate, length: samples.length, duration: seconds, channels: [samples] };
}
const cases = [
  [60, ['A', 'C', 'E'], 'pluck', 'A minor'],
  [75, ['D', 'Fs', 'A'], 'bright', 'D major'],
  [90, ['D', 'F', 'A'], 'bright', 'D minor'],
  [120, ['C', 'E', 'G'], 'pluck', 'C major'],
  [150, ['D', 'F', 'A'], 'bright', 'D minor'],
  [180, ['A', 'C', 'E'], 'pluck', 'A minor'],
];
for (const [bpm, notes, timbre, key] of cases) {
  const actual = measureAudio(fixture(bpm, notes, timbre));
  assert.ok(Math.abs(actual.bpm - bpm) <= 2, `${bpm} BPM measured as ${actual.bpm}`);
  assert.equal(actual.key, key, `${bpm} BPM key`);
  console.log(`${bpm} BPM / ${key}: measured ${actual.bpm} BPM / ${actual.key}`);
}
const sample = parsePcmWav(synthesizeSampleWav());
assert.ok(sample);
assert.equal(measureAudio(sample).bpm, 120);
assert.throws(
  () =>
    measureAudio({
      sampleRate,
      length: sampleRate * 8,
      duration: 8,
      channels: [new Float32Array(sampleRate * 8)],
    }),
  /silent/,
);
console.log('Built-in sample and silence checks passed.');

// 24 major/minor keys with a regular pulse, plus chords without a beat.
const sr = 22050,
  n = sr * 8;
const notes = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
for (const p of ['bright', 'pluck', 'pure']) {
  let miss = [];
  for (const [i, note] of notes.entries())
    for (const m of [0, 1]) {
      const s = new Float32Array(n);
      const bpm = [60, 75, 90, 110, 120, 128, 142, 150, 168, 180, 185, 100][i],
        b = 60 / bpm;
      const f = [0, m ? 3 : 4, 7].map((step) => 261.63 * 2 ** ((i + step) / 12));
      for (let j = 0; j < n; j++) {
        const t = j / sr,
          ph = t % b;
        s[j] = p === 'pure' ? 0 : Math.sin(Math.PI * 2 * 68 * ph) * Math.exp(-32 * ph) * 0.55;
        for (let hz of f)
          s[j] +=
            (Math.sin(2 * Math.PI * hz * t) + (p === 'bright' ? 0.23 * Math.sin(4 * Math.PI * hz * t) : 0)) *
            0.105 *
            (p === 'pluck' ? Math.exp(-ph * 6) : 0.8);
      }
      const r = measureAudio({ channels: [s], duration: 8, length: n, sampleRate: sr });
      if (r.key !== note + (m ? ' minor' : ' major') || Math.abs((p === 'pure' ? 0 : bpm) - r.bpm) > 2)
        miss.push(note + (m ? 'm' : 'M') + ' ' + (p === 'pure' ? 0 : bpm) + ' → ' + r.key + ' ' + r.bpm);
    }
  assert.deepEqual(miss, []);
  console.log(p, '24 triads passed');
}

// Negative controls guard against a plausible but invented key or beat.
let seed = 53;
function white() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647 - 0.5;
}
for (const [signal, expected] of [
  [(i) => Math.sin((2 * Math.PI * i * 440) / sr), 0],
  [white, 0],
  [(i) => (i % (sr / 2) < 200 ? white() : 0), 120],
]) {
  const samples = Float32Array.from({ length: n }, (_, i) => signal(i));
  const r = measureAudio({ channels: [samples], duration: n / sr, length: n, sampleRate: sr });
  assert.equal(r.key, 'Key unclear');
  assert.equal(r.bpm, expected);
}
console.log('Pure tone, white noise, and unpitched click controls passed.');

// Test metronome alignment at non-integer beat periods, and avoid treating a
// single repeated drum frequency as proof of a tonal center.
for (const rate of [8000, 22050, 44100, 48000]) {
  for (const [bpm, hz] of [
    [83, 55],
    [117, 65],
    [123, 80],
    [137, 400],
    [175, 620],
  ]) {
    const seconds = 16,
      offset = 0.137;
    const samples = Float32Array.from({ length: rate * seconds }, (_, i) => {
      if (i / rate < offset) return 0;
      const beat = (i / rate - offset) % (60 / bpm);
      return Math.sin(beat * 2 * Math.PI * hz) * Math.exp(-beat * 48);
    });
    const r = measureAudio({
      sampleRate: rate,
      length: samples.length,
      duration: seconds,
      channels: [samples],
    });
    assert.equal(r.bpm, bpm, `${rate} Hz: ${bpm} BPM`);
    assert.equal(r.alternateBpm, bpm * (bpm >= 100 ? 0.5 : 2));
    assert.ok(Math.abs(r.phase - offset) < 0.015, `${bpm} BPM: phase ${r.phase}`);
    assert.equal(r.key, 'Key unclear');
  }
}
console.log('20 off-grid drum passages: tempo, half-time precision, phase and unclear key passed.');

// Verify both directions for each pair, including the enharmonic pitch labels.
import {
  wheel,
  compatible,
  camelot,
  tonicTriad,
  transition,
  parsePrint,
  token,
  melodyReply,
  joinBeats,
  dailyBeat,
  pairTitle,
} from '../lib/music.ts';
for (const current of wheel) {
  const [relative, left, right] = compatible(current.code);
  assert.equal(camelot(current.key), current.code);
  assert.equal(compatible(relative.code)[0], current);
  const [root, third, fifth] = tonicTriad(current.key);
  const minor = current.key.endsWith(' minor');
  assert.equal(notes[root % 12], current.key.split(' ')[0]);
  assert.equal(third - root, minor ? 3 : 4);
  assert.equal(fifth - root, 7);
  assert.equal((tonicTriad(relative.key)[0] - root + 12) % 12, minor ? 3 : 9);
  for (const other of wheel) {
    const a = { bpm: 125, code: current.code, art: 0 },
      b = { bpm: 62.5, code: other.code, art: 1 };
    const pair = { ...b, previous: a };
    assert.deepEqual(parsePrint(token(pair)), pair);
    const result = transition(a, b);
    assert.equal(
      result.relation,
      current === other ? 'same' : [relative, left, right].includes(other) ? 'related' : 'contrast',
    );
    assert.equal(result.change, 0);
    assert.equal(result.count, 2);
  }
}
const original = { bpm: 120, code: '8B', art: 0 };
const expectedTransition = { relation: 'related', normalized: 116, gap: -4 };
for (const [tempo, factor] of [
  [58, 2],
  [116, 1],
  [232, 0.5],
]) {
  const incoming = { bpm: tempo, code: '8A', art: 1 };
  const { count, change, ...fact } = transition(original, incoming);
  assert.deepEqual(fact, expectedTransition);
  assert.equal(count, factor);
  assert.equal(change.toFixed(1), '3.4');
  assert.equal(pairTitle(original, incoming, { together: 'yes', surprise: 'no' }), 'yes');
}
for (const { code } of wheel) {
  const base = { ...original, code, previous: { ...original }, name: 'private.mp3' };
  for (const art of [0, 1, 2]) {
    const reply = melodyReply(base, art);
    assert.equal(reply.code, compatible(code)[art].code);
    assert.equal(reply.bpm, base.bpm);
    assert.equal(reply.art, art);
    assert.deepEqual(reply.previous, { ...original, code });
    assert.deepEqual(parsePrint(token(reply)), reply);
    assert.equal(transition(base, reply).relation, 'related');
    assert.deepEqual(joinBeats(base, { ...reply, name: 'second.mp3' }), reply);
  }
}
const uniqueDays = new Set();
for (let i = 0; i < 264; i++) {
  const morning = dailyBeat(new Date(2026, 0, i + 1, 0, 1));
  const night = dailyBeat(new Date(2026, 0, i + 1, 23, 59));
  assert.deepEqual(morning, night);
  assert.deepEqual(parsePrint(token(morning)), morning);
  uniqueDays.add(token(morning));
}
assert.equal(uniqueDays.size, 264);
assert.deepEqual(tonicTriad('Key unclear'), []);
console.log('24 tonic chords, relative major/minor, 576 transitions and paired card links passed.');

// Quiet kicks under sustained harmony used to be rejected as a flat envelope.
// The same waveform with the kick removed must produce no BPM.
const weakRate = 22050;
const length = weakRate * 16;
const kicks = [72, 120, 128].map((tempo) =>
  Float32Array.from({ length }, (_, i) => {
    const phase = (i / weakRate) % (60 / tempo);
    return 0.1 * Math.sin(2 * Math.PI * 68 * phase) * Math.exp(-32 * phase);
  }),
);
for (const [i, root] of notes.entries())
  for (const interval of [3, 4]) {
    const tones = [0, interval, 7].map((x) => 2 * Math.PI * 440 * 2 ** ((i + x - 9) / 12));
    const chord = Float32Array.from({ length }, (_, j) =>
      tones.reduce((v, w) => v + 0.12 * Math.sin(w * (j / weakRate)), 0),
    );
    const key = root + (interval === 3 ? ' minor' : ' major');
    for (const [k, tempo] of [72, 120, 128, 0].entries()) {
      const signal = tempo ? chord.map((v, j) => v + kicks[k][j]) : chord.slice(0, length / 2);
      const r = measureAudio({
        sampleRate: weakRate,
        duration: signal.length / weakRate,
        length: signal.length,
        channels: [signal],
      });
      assert.ok(
        Math.abs(r.bpm - tempo) <= (tempo ? 1 : 0),
        key + ' expected ' + tempo + ' measured ' + r.bpm,
      );
      assert.equal(r.key, key);
    }
  }
for (const rate of [8000, 22050, 44100, 48000]) {
  for (const seconds of [4, 16]) {
    for (const tempo of [0, 60, 120, 140, 180]) {
      let seed = 1729;
      const noise = Float32Array.from({ length: rate * seconds }, (_, i) => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const pulse = tempo ? Math.exp(-32 * ((i / rate) % (60 / tempo))) : 1;
        return (seed / 2 ** 32 - 0.5) * 0.7 * pulse;
      });
      const r = measureAudio({
        sampleRate: rate,
        duration: seconds,
        length: noise.length,
        channels: [noise],
      });
      assert.ok(
        Math.abs(r.bpm - tempo) <= (tempo ? 1 : 0),
        rate + ' Hz ' + seconds + 's ' + tempo + ' BPM measured ' + r.bpm,
      );
      assert.equal(r.key, 'Key unclear');
    }
  }
}
console.log('72 quiet kicks, 24 sustained chords, 40 noise / click passages at 4s and 16s passed.');
