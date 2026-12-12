import type { HomeStrings } from './home-i18n';

export const sleeves = ['sunset', 'midnight', 'bloom'] as const;
export const referenceTempos = [60, 72, 80, 90, 100, 110, 120, 128, 140, 150, 160, 180] as const;
export const demos = [
  { title: 'Golden Hour', style: 'House', art: 0 },
  { title: 'Midnight Drive', style: 'Synthwave', art: 1 },
  { title: 'In Bloom', style: 'Lo-fi', art: 2 },
];
export const pitches = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
// Moving clockwise goes up a fifth. Relative minors share the number.
export const wheel = Array.from({ length: 24 }, (_, i) => ({
  code: String((i % 12) + 1) + (i < 12 ? 'A' : 'B'),
  key: pitches[((i < 12 ? 8 : 11) + 7 * i) % 12] + (i < 12 ? ' minor' : ' major'),
}));
export function compatible(code: string) {
  const i = wheel.findIndex((k) => k.code === code);
  if (i < 0) return [];
  const base = i < 12 ? 0 : 12;
  return [(i + 12) % 24, base + ((i + 11) % 12), base + ((i + 1) % 12)].map((n) => wheel[n]);
}
export function camelot(key: string) {
  return wheel.find((k) => k.key === key)?.code || '';
}
// Close voicings centered around middle C for comparing relative tonics.
export function tonicTriad(key: string) {
  const pitch = pitches.indexOf(key.split(' ')[0]);
  if (pitch < 0 || !camelot(key)) return [];
  const root = 54 + ((pitch + 6) % 12);
  return [root, root + (key.endsWith(' minor') ? 3 : 4), root + 7];
}
export function keyName(key: string, t: HomeStrings) {
  const [root, mode] = key.split(' ');
  return camelot(key) ? root + ' ' + (mode === 'major' ? t.major : t.minor) : t.keyUnclear;
}
export function num(locale: string, n: number, sign = false) {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 1,
    signDisplay: sign ? 'exceptZero' : 'auto',
  }).format(n);
}
type Beat = { bpm: number; code: string; art: number };
export type Print = Beat & { previous?: Beat };
function beatToken(p: Beat) {
  return [p.bpm, p.code, p.art].join('-');
}
// The newest pick is the next listener's reference. Carry at most one
// predecessor so even a long chain never exposes a history of participants.
export function token(p: Print) {
  return beatToken(p) + (p.previous ? '~' + beatToken(p.previous) : '');
}
function parseBeat(s: string): Beat | null {
  const match = /^([1-9]\d{1,2}(?:\.5)?)-(1[012]|[1-9])([AB])-([012])$/.exec(s);
  if (!match || +match[1] < 30 || +match[1] > 380) return null;
  return { bpm: +match[1], code: match[2] + match[3], art: +match[4] };
}
export function parsePrint(s?: string): Print | null {
  if (!s || s.length > 28) return null;
  const [now, before, extra] = s.split('~');
  const latest = parseBeat(now);
  if (!latest || extra !== undefined) return null;
  if (before === undefined) return latest;
  const previous = parseBeat(before);
  return previous ? { ...latest, previous } : null;
}
export function transition(a: Print, b: Print) {
  const relation =
    a.code === b.code ? 'same' : compatible(a.code).some((k) => k.code === b.code) ? 'related' : 'contrast';
  // Keep the reference deck steady. Shift the incoming deck, allowing half/double counts.
  const count = [1, 0.5, 2].sort(
    (x, y) => Math.abs(Math.log2(a.bpm / (b.bpm * x))) - Math.abs(Math.log2(a.bpm / (b.bpm * y))),
  )[0];
  const normalized = b.bpm * count;
  const change = (a.bpm / normalized - 1) * 100;
  return { relation, count, change, normalized, gap: normalized - a.bpm } as const;
}

export type CardSource = 'sample' | 'upload' | 'mixed' | 'melody' | 'saved' | 'daily';

// Copy the musical values, never the participant's history or any file properties.
export function joinBeats(from: Print, to: Print): Print {
  const beat = ({ bpm, code, art }: Print) => ({ bpm, code, art });
  return { ...beat(to), previous: beat(from) };
}

export function melodyReply(base: Print, art: number): Print {
  // A relative key or one step around the circle of fifths, at the same tempo.
  const chord = compatible(base.code)[art];
  return joinBeats(base, { bpm: base.bpm, code: chord.code, art });
}

// A shared daily prompt based on the local calendar. No account, streak, or device identifier.
export function dailyBeat(date: Date): Print {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  const tempos = [96, 126, 92, 108, 120, 82, 116, 132, 104, 128, 88];
  const cycle = (n: number, size: number) => ((n % size) + size) % size;
  return {
    bpm: tempos[cycle(day, tempos.length)],
    code: wheel[cycle(day * 7, wheel.length)].code,
    art: cycle(day, sleeves.length),
  };
}

export function pairTitle(from: Print, to: Print, t: HomeStrings) {
  const match = transition(from, to);
  return match.relation === 'contrast' || Math.abs(match.change) > 8 ? t.surprise : t.together;
}
export function cardLine(p: Print, t: HomeStrings) {
  return p.previous ? pairTitle(p.previous, p, t) + ' · ' + t.duetQuestion : t.challenge;
}
export function csv(rows: { name: string; bpm: number; key: string }[]) {
  function cell(value: string) {
    // Stop spreadsheet programs interpreting an untrusted track title as a formula.
    const safe = /^[\s\u0000-\u001f]*[=+@\-]/.test(value) ? "'" + value : value;
    return '"' + safe.replaceAll('"', '""') + '"';
  }
  return (
    '\ufeffTrack,BPM,Key,Camelot\r\n' +
    rows.map((r) => [cell(r.name), r.bpm || '', cell(r.key), camelot(r.key)].join(',')).join('\r\n')
  );
}
export function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function trackEvent(event: string, fields: Record<string, string | boolean | number> = {}) {
  try {
    (window as Window & { gtag?: (...args: unknown[]) => void }).gtag?.('event', event, fields);
  } catch {
    /* analytics are optional */
  }
}

// Prefer harmonically close tracks, then small tempo changes. Ranking is an
// audition order, never an asserted probability that a transition will work.
export function auditionCost(from: Print, incoming: Print) {
  const { relation, change, count } = transition(from, incoming);
  return Math.abs(change) + (relation === 'contrast' ? 8 : 0) + (count === 1 ? 0 : 1);
}
