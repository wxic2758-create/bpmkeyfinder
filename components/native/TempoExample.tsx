'use client';

import { useEffect, useRef, useState } from 'react';
import { Play, Square } from 'lucide-react';
import { useHomeLocale } from '../../lib/home-i18n';
import { num, trackEvent } from '../../lib/music';
import { audioContextCtor } from '../../lib/read-audio';

// With 58 and 116, the accented clicks land in the very same places.
export default function TempoExample() {
  const { t, locale } = useHomeLocale();
  const [active, setActive] = useState(0);
  const [failed, setFailed] = useState(false);
  const current = useRef<AudioContext | null>(null);
  const controls = useRef<HTMLDivElement>(null);
  function stop() {
    const ctx = current.current;
    current.current = null;
    if (ctx) void ctx.close().catch(() => {});
    setActive(0);
  }
  useEffect(() => {
    const details = controls.current?.closest('details');
    const toggle = () => {
      if (!details?.open) stop();
    };
    details?.addEventListener('toggle', toggle);
    window.addEventListener('preview-demo', stop);
    return () => {
      details?.removeEventListener('toggle', toggle);
      window.removeEventListener('preview-demo', stop);
      stop();
    };
  }, []);
  async function listen(bpm: number) {
    if (active === bpm) return stop();
    for (const name of ['preview-demo', 'stop-demo', 'stop-motif']) window.dispatchEvent(new Event(name));
    setFailed(false);
    try {
      const Ctor = audioContextCtor();
      if (!Ctor) throw Error();
      const ctx = new Ctor();
      current.current = ctx;
      await ctx.resume();
      if (current.current !== ctx) return;
      setActive(bpm);
      const clicks = bpm === 58 ? 4 : 8;
      const start = ctx.currentTime + 0.05;
      for (let i = 0; i < clicks; i++) {
        const when = start + (60 * i) / bpm;
        const accent = bpm === 58 || i % 2 === 0;
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.frequency.value = accent ? 840 : 1160;
        env.gain.setValueAtTime(accent ? 0.15 : 0.065, when);
        env.gain.exponentialRampToValueAtTime(0.0001, when + 0.085);
        osc.connect(env).connect(ctx.destination);
        osc.start(when);
        osc.stop(when + 0.1);
        if (i === clicks - 1)
          osc.onended = () => {
            if (current.current === ctx) stop();
          };
      }
      trackEvent('tempo_example', { example: bpm });
    } catch {
      stop();
      setFailed(true);
    }
  }
  return (
    <div className="tempo-example" ref={controls}>
      {[58, 116, 120].map((n) => (
        <button
          key={n}
          onClick={() => void listen(n)}
          aria-pressed={active === n}
          aria-label={(active === n ? t.pause : t.play) + ' · ' + num(locale, n) + ' BPM'}
        >
          {active === n ? <Square /> : <Play />} {num(locale, n)} BPM
        </button>
      ))}
      {failed && <p role="alert">{t.errorPlayback}</p>}
    </div>
  );
}
