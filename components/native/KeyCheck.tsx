'use client';

import { useEffect, useRef, useState } from 'react';
import { Play, Square } from 'lucide-react';
import { useHomeLocale } from '../../lib/home-i18n';
import { audioContextCtor, type AudioInfo } from '../../lib/read-audio';
import { camelot, compatible, keyName, pitches, tonicTriad, trackEvent } from '../../lib/music';
import { source } from './Player';

// Keep the excerpt identical for both choices. Only the resolving chord changes.
function playEnding(ctx: AudioContext, track: AudioInfo, notes: number[]) {
  const now = ctx.currentTime + 0.04;
  const chord = now + 2;
  const clip = ctx.createGain();
  clip.connect(ctx.destination);
  clip.gain
    .setValueAtTime(0, now)
    .linearRampToValueAtTime(0.78, now + 0.025)
    .setValueAtTime(0.78, chord - 0.06)
    .linearRampToValueAtTime(0, chord);
  source(ctx, track, clip).start(now, track.length - 2, 2);
  const gain = ctx.createGain();
  gain.connect(ctx.destination);
  gain.gain
    .setValueAtTime(0, chord)
    .linearRampToValueAtTime(0.06, chord + 0.035)
    .exponentialRampToValueAtTime(0.019, chord + 0.9)
    .linearRampToValueAtTime(0, chord + 1.45);
  const voices = notes.map((midi) => {
    const osc = ctx.createOscillator();
    osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    osc.connect(gain);
    osc.start(chord);
    osc.stop(chord + 1.46);
    return osc;
  });
  return voices[0];
}

export default function KeyCheck({ track }: { track: AudioInfo }) {
  const { t } = useHomeLocale();
  const context = useRef<AudioContext | null>(null);
  const [playing, select] = useState<number | null>(null);
  const [failed, showError] = useState(false);
  const code = camelot(track.key);
  const relative = compatible(code)[0];
  function close() {
    if (context.current) void context.current.close().catch(() => {});
    context.current = null;
  }
  useEffect(() => {
    window.dispatchEvent(new Event('preview-demo'));
    window.dispatchEvent(new Event('stop-demo'));
    window.dispatchEvent(new Event('stop-motif'));
    return close;
  }, []);
  async function listen(index: number, notes: number[]) {
    close();
    showError(false);
    if (index === playing) {
      select(null);
      return;
    }
    let ctx: AudioContext | undefined;
    try {
      const Ctor = audioContextCtor();
      if (!Ctor) throw Error();
      ctx = new Ctor();
      context.current = ctx;
      select(index);
      await ctx.resume();
      if (context.current !== ctx) return;
      const ending = playEnding(ctx, track, notes);
      ending.onended = () => {
        if (context.current === ctx) {
          close();
          select(null);
        }
      };
      trackEvent('key_audition', { relative: index === 1 });
    } catch {
      if (ctx && context.current !== ctx) return;
      close();
      select(null);
      showError(true);
    }
  }
  if (!relative) return null;
  return (
    <div className="tonic-check">
      <p>{t.chordHint}</p>
      {[{ key: track.key, code }, relative].map(({ key, code }, i) => {
        const notes = tonicTriad(key);
        return (
          <button key={code} aria-pressed={playing === i} onClick={() => void listen(i, notes)}>
            <span className="tone-control">
              {playing === i ? <Square fill="currentColor" /> : <Play fill="currentColor" />}
            </span>
            <span>
              <small>{i ? t.relative : t.resultHeading}</small>
              <strong>
                <bdi>
                  {keyName(key, t)} · {code}
                </bdi>
              </strong>
            </span>
            <bdi dir="ltr">{notes.map((note) => pitches[note % 12]).join(' · ')}</bdi>
          </button>
        );
      })}
      {failed && <p role="alert">{t.errorPlayback}</p>}
    </div>
  );
}
