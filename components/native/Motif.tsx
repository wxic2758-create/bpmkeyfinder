'use client';
import { useEffect, useRef, useState } from 'react';
import { AudioLines, Square } from 'lucide-react';
import { useHomeLocale } from '../../lib/home-i18n';
import { audioContextCtor } from '../../lib/read-audio';
import { pitches, trackEvent, type Print, wheel } from '../../lib/music';

// A postcard is a tiny score. Its cover chooses the voicing and the remaining
// two fields determine all pitches and timing. No notes come from the source.
function motif(ctx: AudioContext, print: Print, start: number) {
  const key = wheel.find((k) => k.code === print.code)!.key;
  const [note, mode] = key.split(' ');
  const root = 48 + pitches.indexOf(note);
  const third = mode === 'minor' ? 3 : 4;
  const notes = [
    [0, third, 7, 12, 14, 7, third, 12],
    [12, 7, third, 2, 0, 7, third, 0],
    [0, 7, 12, third + 12, 7, 2, third, 0],
  ][print.art];
  const bus = ctx.createGain();
  bus.gain.value = 0.28;
  bus.connect(ctx.destination);
  const step = 60 / print.bpm;
  function pluck(midi: number, time: number, level: number, duration: number) {
    const osc = ctx.createOscillator(),
      env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    env.gain.setValueAtTime(0, time);
    env.gain.linearRampToValueAtTime(level, time + 0.014);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(env);
    env.connect(bus);
    osc.start(time);
    osc.stop(time + duration + 0.01);
    return osc;
  }
  const tail = Math.max(0.46, Math.min(1.45, step * 2));
  for (let i = 0; i < notes.length; i++) {
    const when = start + step * i;
    pluck(root + notes[i] + 12, when, 0.58, tail);
    pluck(root + notes[i] + 24, when, 0.115, tail * 0.48);
    if (i % 2 === 0) pluck(root + (i % 4 === 0 ? 0 : 7) - 12, when, 0.42, tail);
  }
  return pluck(root, start + 7 * step, 0.36, tail + 0.12);
}
export default function Motif({ print }: { print: Print }) {
  const { t } = useHomeLocale();
  const context = useRef<AudioContext | null>(null);
  const [playing, setPlaying] = useState(false),
    [failed, fail] = useState(false);
  function stop() {
    if (context.current) void context.current.close().catch(() => {});
    context.current = null;
    setPlaying(false);
  }
  useEffect(() => {
    window.addEventListener('stop-motif', stop);
    return () => {
      window.removeEventListener('stop-motif', stop);
      stop();
    };
  }, [print.art, print.bpm, print.code, print.previous?.art, print.previous?.bpm, print.previous?.code]);
  async function play() {
    if (playing) {
      stop();
      return;
    }
    window.dispatchEvent(new Event('stop-motif'));
    window.dispatchEvent(new Event('stop-demo'));
    window.dispatchEvent(new Event('preview-demo'));
    let ctx: AudioContext | undefined;
    try {
      const Ctor = audioContextCtor();
      if (!Ctor) throw new Error();
      ctx = new Ctor();
      context.current = ctx;
      await ctx.resume();
      if (context.current !== ctx) return;
      fail(false);
      setPlaying(true);
      trackEvent('motif_play', { pair: !!print.previous });
      let start = ctx.currentTime + 0.045;
      if (print.previous) {
        motif(ctx, print.previous, start);
        start += (8 * 60) / print.previous.bpm;
      }
      motif(ctx, print, start).onended = () => {
        if (context.current === ctx) stop();
      };
    } catch {
      if (!ctx || context.current === ctx) {
        stop();
        fail(true);
      }
    }
  }
  return (
    <>
      <button type="button" className="motif" onClick={() => void play()}>
        {playing ? <Square fill="currentColor" /> : <AudioLines />}
        {playing ? t.pause : print.previous ? t.duetPlay : t.motif}
      </button>
      {failed && <p role="alert">{t.errorPlayback}</p>}
    </>
  );
}
