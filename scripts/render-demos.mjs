// Original eight-bar sketches. Run with node scripts/render-demos.mjs and ffmpeg.
// Deliberately unsampled so they can be auditioned and analyzed locally.
import { execFileSync } from 'node:child_process';
import { measureAudio } from '../lib/audio-analyzer.ts';
const rate = 44100,
  tau = Math.PI * 2,
  sine = (x) => Math.sin(tau * x);
const songs = [
  [
    'sunset',
    120,
    48,
    [
      [0, 4, 7, 11],
      [5, 9, 12, 16],
      [0, 4, 7, 11],
      [7, 11, 14, 17],
    ],
    [12, 16, 19, 23, 21, 19, 14, 16],
  ],
  [
    'midnight',
    116,
    45,
    [
      [0, 3, 7, 10],
      [0, 3, 7, 12],
      [8, 12, 15, 19],
      [5, 8, 12, 15],
    ],
    [12, 15, 19, 22, 24, 19, 15, 10],
  ],
  [
    'bloom',
    84,
    50,
    [
      [0, 3, 7, 12],
      [5, 8, 12, 17],
      [0, 3, 7, 10],
      [7, 10, 14, 17],
    ],
    [12, 19, 17, 15, 12, 10, 7, 15],
  ],
];
for (const [j, [name, bpm, root, chords, lead]] of songs.entries()) {
  let seed = 13,
    last = 0;
  const noise = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed / 2147483647 - 0.5) * 2;
  };
  const b = 60 / bpm,
    total = Math.round(32 * b * rate),
    mix = new Float32Array(total);
  const f = (n) => 440 * 2 ** ((root + n - 69) / 12);
  function add(beat, duration, fn) {
    const start = Math.round(beat * b * rate);
    for (let i = 0; i < duration * rate && start + i < total; i++)
      mix[start + i] += fn(i / rate) * Math.min(1, (duration - i / rate) * 120);
  }
  for (let k = 0; k < 32; k++) {
    const chord = chords[Math.floor(k / 4) % 4],
      bass = f(chord[0] - 12);
    add(
      k,
      0.4,
      (t) =>
        0.65 * sine(53 * t + 2.3 * (1 - Math.exp(-38 * t))) * Math.exp(-11 * t) +
        0.14 * noise() * Math.exp(-160 * t),
    );
    if (k % 2) add(k, 0.23, (t) => 0.17 * (noise() + sine(196 * t) * Math.exp(-24 * t)) * Math.exp(-20 * t));
    for (let a = 0; a < 4; a++)
      add(k + a / 4 + (j === 2 && a % 2 ? 0.035 : 0), 0.105, (t) => {
        const n = noise(),
          hi = n - last;
        last = n;
        return hi * [0.028, 0.011, 0.078, 0.016][a] * Math.exp(-(a === 2 ? 35 : 85) * t);
      });
    for (const shift of j === 1 ? [0, 0.5] : [0.25]) {
      add(
        k + shift,
        j === 1 ? b * 0.43 : b * 0.73,
        (t) => 0.25 * (sine(bass * t) + 0.23 * sine(bass * 2 * t)) * Math.min(1, t * 65) * Math.exp(-2 * t),
      );
    }
    if (k % 2 === 0)
      chord.forEach((note, i) => {
        const hz = f(note);
        add(
          k + 0.006 * i,
          2 * b,
          (t) =>
            (sine(hz * t + 0.25 * sine(2 * hz * t)) + sine(hz * 1.003 * t)) *
            0.057 *
            Math.min(1, t * (j === 1 ? 6 : 65)) *
            Math.exp(-(j === 1 ? 0.8 : 2.7) * t),
        );
      });
    for (const a of j === 1 ? [0, 0.25, 0.5, 0.75] : k % 4 === 3 ? [0.5] : [0, 0.5]) {
      if (j !== 1 && k % 3 === 2 && a === 0) continue;
      const hz = f(j === 1 ? 12 + chord[(k + 4 * a) % 4] : lead[(k + 2 * a) % 8]);
      const tone = (t) =>
        (sine(hz * t + Math.exp(-10 * t) * 0.6 * sine(hz * 2 * t)) + 0.18 * sine(hz * 2.001 * t)) *
        Math.min(1, t * 220) *
        Math.exp(-(j === 1 ? 16 : 7) * t);
      add(k + a, b * 1.45, (t) => tone(t) * 0.125);
      add(k + a + 0.75, b, (t) => tone(t) * 0.039);
    }
  }
  for (let i = 0; i < total; i++)
    mix[i] = Math.tanh(mix[i]) * Math.min(1, (total - i) / (rate * 0.27), i / 90);
  console.log(
    name,
    measureAudio({ sampleRate: rate, length: total, duration: total / rate, channels: [mix] }),
  );
  execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-f',
      'f32le',
      '-ar',
      String(rate),
      '-ac',
      '1',
      '-i',
      'pipe:0',
      '-b:a',
      '128k',
      'public/records/' + name + '.mp3',
    ],
    { input: Buffer.from(mix.buffer) },
  );
}
