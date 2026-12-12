import type { MeasurementResult } from './audio-analyzer';

const pitchClasses = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

export function wheel(key: string) {
  const [root, mode, extra] = key.split(' ');
  const pitch = pitchClasses.indexOf(root);
  if (pitch < 0 || extra !== undefined || (mode !== 'major' && mode !== 'minor')) return null;
  // Relative major is three semitones above the minor tonic.
  const major = (pitch + (mode === 'minor' ? 3 : 0)) % 12;
  return { slot: (7 + major * 7) % 12 + 1, side: mode === 'minor' ? 'A' : 'B' };
}

export function notation(key: string) {
  const k = wheel(key);
  return k ? String(k.slot) + k.side : '';
}

export function compare(a: MeasurementResult, b: MeasurementResult) {
  const x = wheel(a.key), y = wheel(b.key);
  const relation = !x || !y ? 'unknown' : x.slot !== y.slot ? 'different'
    : x.side === y.side ? 'same' : 'relative';
  const delta = a.bpm > 0 && b.bpm > 0 ? b.bpm - a.bpm : null;
  // Compare the estimates themselves, never infer a mix or a confidence score.
  const factor = delta === null ? null : a.bpm === 2 * b.bpm ? '× 2' : b.bpm === 2 * a.bpm ? '÷ 2' : null;
  return { relation, delta, factor };
}

type Action = 'visit' | 'sample' | 'start' | 'result' | 'listen' | 'compare' | 'preview' |
  'download_requested' | 'copy_text' | 'share_open' | 'share_cancel' | 'share_error' | 'link_result';

// Local test observer only. No persistence, network, identifiers or result data.
export function observe(action: Action) {
  if (process.env.NEXT_PUBLIC_BUILD_ENV !== 'production')
    window.dispatchEvent(new CustomEvent('tunebpmkey:studio', { detail: action }));
}

export function formatKey(key: string, major: string, minor: string, unclear: string) {
  if (!notation(key)) return unclear;
  const [root, mode] = key.split(' ');
  return root + ' ' + (mode === 'major' ? major : minor);
}

// Root position in a compact register around middle C. The relative
// minor is three semitones below the major tonic, and vice versa.
export function keyCheck(key: string) {
  const parsed = wheel(key);
  if (!parsed) return null;
  const pitch = pitchClasses.indexOf(key.split(' ')[0]);
  const minor = parsed.side === 'A';
  function triad(root: number, isMinor: boolean) {
    const midi = 54 + (root + 6) % 12;
    return {
      key: pitchClasses[root] + (isMinor ? ' minor' : ' major'),
      notes: [midi, midi + (isMinor ? 3 : 4), midi + 7],
    };
  }
  return [triad(pitch, minor), triad((pitch + (minor ? 3 : 9)) % 12, !minor)];
}
