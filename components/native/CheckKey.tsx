import { useEffect, useRef, useState } from 'react';
import { useHomeLocale } from '../../lib/home-i18n';
import { keyCheck, notation, formatKey } from '../../lib/studio';
import { studio } from '../../locales/studio';

type Voice = { ctx: AudioContext; gain: GainNode; oscillators: OscillatorNode[] };

function release(voice: Voice) {
  const { ctx, oscillators, gain } = voice;
  const now = ctx.currentTime;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setTargetAtTime(0, now, .004);
  for (const osc of oscillators) {
    osc.onended = null;
    osc.stop(now + .02);
  }
  setTimeout(() => { void ctx.close().catch(() => {}); }, 30);
}

export default function CheckKey({ value, silence }: { value: string; silence: () => void }) {
  const { locale, t } = useHomeLocale();
  const labels = studio(locale);
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const voice = useRef<Voice | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const chords = keyCheck(value);
  useEffect(() => {
    if (open) dialog.current?.showModal();
    return () => {
      if (voice.current) release(voice.current);
      voice.current = null;
    };
  }, [open]);

  function stop() {
    if (voice.current) release(voice.current);
    voice.current = null;
    setPlaying(null);
  }

  async function listen(index: number, notes: number[]) {
    stop();
    if (playing === index) return;
    setFailed(false);
    let active: Voice | undefined;
    try {
      const ctx = new AudioContext();
      active = { ctx, gain: ctx.createGain(), oscillators: [] };
      voice.current = active;
      setPlaying(index);
      await ctx.resume();
      if (voice.current !== active) return;
      const start = ctx.currentTime + .025;
      const { gain, oscillators } = active;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(.055, start + .035);
      gain.gain.exponentialRampToValueAtTime(.025, start + 1);
      gain.gain.linearRampToValueAtTime(0, start + 1.5);
      gain.connect(ctx.destination);
      for (const note of notes) {
        const osc = ctx.createOscillator();
        osc.frequency.value = 440 * 2 ** ((note - 69) / 12);
        osc.connect(gain);
        osc.start(start);
        osc.stop(start + 1.51);
        oscillators.push(osc);
      }
      oscillators[0].onended = () => {
        if (voice.current === active) stop();
      };
    } catch {
      if (active && voice.current !== active) return;
      stop();
      setFailed(true);
    }
  }

  if (!chords) return null;
  return <>
    <button type="button" ref={trigger} className="check-key" aria-haspopup="dialog" onClick={() => {
      silence();
      setFailed(false);
      setOpen(true);
    }}>{labels.keyTitle}</button>
    {open && <dialog className="key-dialog" ref={dialog} aria-label={labels.keyTitle} onClose={() => {
      stop();
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
    }}>
      <div className="note-head">
        <h2>{labels.keyTitle}</h2>
        <button type="button" className="plain" onClick={() => dialog.current?.close()}>{t.close} ×</button>
      </div>
      <p>{labels.keyHint}</p>
      {chords.map(({key,notes},i) =>
        <button className="chord" type="button" key={key} aria-pressed={playing===i} onClick={() => void listen(i, notes)}>
          <span>{playing===i ? '■ ' + labels.stop : '▶ ' + (i ? t.relative : t.estimate)}</span>
          <bdi>{formatKey(key,t.major,t.minor,t.keyUnclear)} · {notation(key)}</bdi>
        </button>)}
      {failed && <p role="alert">{t.errorPlayback}</p>}
    </dialog>}
  </>;
}
