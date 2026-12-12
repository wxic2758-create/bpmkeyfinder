import { parsePcmWav, type DecodedAudio, type MeasurementResult } from './audio-analyzer';
import type { HomeStringKey } from './home-i18n';
import { trackEvent, sleeves } from './music';
type WebkitAudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
  webkitOfflineAudioContext?: typeof OfflineAudioContext;
};

const MAX_BYTES = 25_000_000;
const MIN_SECONDS = 4;
const MAX_SECONDS = 10 * 60;

export function audioContextCtor(): typeof AudioContext | null {
  const w = window as WebkitAudioWindow;
  return window.AudioContext ?? w.webkitAudioContext ?? null;
}

function bufferToDecoded(buffer: AudioBuffer): DecodedAudio {
  return {
    sampleRate: buffer.sampleRate,
    length: buffer.length,
    duration: buffer.duration,
    channels: Array.from({ length: buffer.numberOfChannels }, (_, ch) => buffer.getChannelData(ch)),
  };
}

async function decodeAudioBytes(bytes: ArrayBuffer): Promise<DecodedAudio> {
  const wav = parsePcmWav(bytes);
  if (wav) return wav;
  const w = window as WebkitAudioWindow;
  const OfflineCtor = window.OfflineAudioContext ?? w.webkitOfflineAudioContext;
  if (OfflineCtor) {
    try {
      const offline = new OfflineCtor(1, 1, 44100);
      return bufferToDecoded(await offline.decodeAudioData(bytes.slice(0)));
    } catch {
      /* try a real audio context next */
    }
  }
  const Ctor = audioContextCtor();
  if (!Ctor) throw new Error('decode');
  const ctx = new Ctor();
  try {
    return bufferToDecoded(await ctx.decodeAudioData(bytes.slice(0)));
  } finally {
    void ctx.close().catch(() => {});
  }
}

function validateFile(file: File): HomeStringKey | null {
  if (!/\.(mp3|wav|flac|m4a)$/i.test(file.name)) return 'errorType';
  if (file.size > MAX_BYTES) return 'errorSize';
  return null;
}

// Check metadata before allocating a full decoded PCM buffer. Some compressed
// files are small on disk but expand to a very long recording in memory.
function probeDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const audio = document.createElement('audio');
    const url = URL.createObjectURL(file);
    let settled = false;
    const finish = (duration: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      audio.onloadedmetadata = null;
      audio.onerror = null;
      audio.removeAttribute('src');
      URL.revokeObjectURL(url);
      resolve(duration);
    };
    const timer = setTimeout(() => finish(null), 6000);
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => finish(Number.isFinite(audio.duration) ? audio.duration : null);
    audio.onerror = () => finish(null);
    audio.src = url;
    audio.load();
  });
}

export type Input = { name: string; file?: File; art: number };
export type AudioInfo = MeasurementResult & { audio: DecodedAudio; duration: number; peaks: number[] };

async function getFile(input: Input, signal: AbortSignal) {
  if (input.file) return input.file;
  const response = await fetch('/records/' + sleeves[input.art] + '.mp3', { signal });
  if (!response.ok) throw new Error('errorDecode');
  return new File([await response.blob()], input.name + '.mp3', { type: 'audio/mpeg' });
}
function measure(passage: DecodedAudio, signal: AbortSignal) {
  return new Promise<MeasurementResult>((resolve, reject) => {
    const worker = new Worker(new URL('./audio-worker.ts', import.meta.url), { type: 'module' });
    const timer = setTimeout(() => finish('errorMeasure'), 30000);
    const abort = () => finish('cancelled');
    function finish(error?: string, result?: MeasurementResult) {
      clearTimeout(timer);
      worker.terminate();
      signal.removeEventListener('abort', abort);
      if (result) resolve(result);
      else reject(new Error(error));
    }
    signal.addEventListener('abort', abort, { once: true });
    worker.onmessage = ({ data }) =>
      finish(/silent/.test(data.error) ? 'errorSilent' : 'errorMeasure', data.result);
    worker.onerror = () => finish('errorMeasure');
    worker.postMessage(passage);
  });
}
export function waveform(pcm: Float32Array, size = 120) {
  const peaks = Array.from({ length: size }, (_, i) => {
    let sum = 0;
    for (let k = Math.floor((pcm.length * i) / size); k < Math.floor((pcm.length * (i + 1)) / size); k++)
      sum += pcm[k] ** 2;
    return Math.sqrt(sum);
  });
  const high = Math.max(...peaks, 1e-8);
  return peaks.map((p) => Math.max(0.04, p / high));
}
export async function analyze(
  input: Input,
  signal: AbortSignal,
  measuring: () => void,
  position?: number,
): Promise<AudioInfo> {
  const source = input.file ? 'upload' : 'sample';
  const file = await getFile(input, signal);
  const issue = validateFile(file);
  if (issue) throw new Error(issue);
  signal.throwIfAborted();
  trackEvent('task_start', { source });
  const duration = await probeDuration(file);
  signal.throwIfAborted();
  if (duration !== null && duration < MIN_SECONDS) throw new Error('errorShort');
  if (duration !== null && duration > MAX_SECONDS) throw new Error('errorLong');
  let decoded: DecodedAudio, watchdog: number | undefined;
  try {
    const bytes = await file.arrayBuffer();
    signal.throwIfAborted();
    decoded = await Promise.race([
      decodeAudioBytes(bytes),
      new Promise<never>((_, reject) => {
        watchdog = window.setTimeout(() => reject(new Error()), 45000);
      }),
    ]);
  } catch {
    throw new Error('errorDecode');
  } finally {
    clearTimeout(watchdog);
  }
  signal.throwIfAborted();
  if (!decoded.length || decoded.duration < MIN_SECONDS) throw new Error('errorShort');
  if (decoded.duration > MAX_SECONDS) throw new Error('errorLong');
  trackEvent('readable_file', { source });
  measuring();
  const sr = decoded.sampleRate,
    max = Math.max(0, decoded.length - 16 * sr);
  let start = Math.floor(position === undefined ? max * 0.4 : Math.min(max, position * sr));
  const length = Math.min(decoded.length, 16 * sr);
  // A quiet breakdown can sit at the default point. Fall back to a louder region
  // only when the interval has no audible material and the user didn't pick it.
  if (position === undefined && max > 0) {
    function power(from: number) {
      let sum = 0;
      for (let i = from; i < from + length; i += 97) sum += decoded.channels[0][i] ** 2;
      return (sum * 97) / length;
    }
    if (power(start) < 1e-7) {
      let best = 0;
      for (let i = 0; i <= max; i += 8 * sr) {
        const p = power(i);
        if (p > best) {
          start = i;
          best = p;
        }
      }
      if (power(max) > best) start = max;
    }
  }
  const audio = {
    length,
    sampleRate: sr,
    duration: length / sr,
    channels: decoded.channels.map((ch) => ch.slice(start, start + length)),
  };
  const full = decoded.duration;
  const result = await measure(audio, signal);
  trackEvent('task_complete', { source, has_bpm: result.bpm > 0 });
  return { ...result, start: start / sr, duration: full, audio, peaks: waveform(audio.channels[0]) };
}
