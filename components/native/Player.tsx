'use client';

import { useState, useEffect, useRef } from 'react';
import { Play, Pause, AudioLines, Timer } from 'lucide-react';
import { audioContextCtor, type AudioInfo } from '../../lib/read-audio';
import { useHomeLocale, interpolate } from '../../lib/home-i18n';
import { num, trackEvent } from '../../lib/music';

export function source(ctx: AudioContext, track: AudioInfo, gain: GainNode) {
  const a = track.audio;
  const buffer = ctx.createBuffer(a.channels.length, a.length, a.sampleRate);
  a.channels.forEach((c, i) => buffer.getChannelData(i).set(c));
  const node = ctx.createBufferSource();
  node.buffer = buffer;
  node.connect(gain);
  return node;
}
function monitor(ctx: AudioContext) {
  const gain = ctx.createGain();
  gain.connect(ctx.destination);
  gain.gain.value = 0.84;
  return gain;
}
export function playBlend(ctx: AudioContext, from: AudioInfo, to: AudioInfo, start: number) {
  // Align an outgoing beat and an incoming beat at the crossover. Both decks
  // keep their original pitch. Large tempo gaps get a shorter transition.
  const period = 60 / from.bpm;
  const beat = from.phase + Math.floor((from.length * 0.62 - from.phase) / period) * period;
  const pre = to.phase + 60 / to.bpm;
  const lead = Math.min(beat, 4);
  const cross = start + lead;
  const overlap = Math.min(Math.abs(from.bpm - to.bpm) > 8 ? 0.12 : 0.85, from.length - beat, pre);
  const left = monitor(ctx),
    right = monitor(ctx);
  left.gain.setValueAtTime(0.84, cross - overlap).linearRampToValueAtTime(0, cross + overlap);
  right.gain
    .setValueAtTime(0, start)
    .setValueAtTime(0, cross - overlap)
    .linearRampToValueAtTime(0.84, cross + overlap);
  const a = source(ctx, from, left),
    b = source(ctx, to, right);
  a.start(start, beat - lead, lead + overlap);
  b.start(Math.max(start, cross - pre), Math.max(0, pre - lead));
  const end = cross + Math.min(4, to.length - pre);
  right.gain.setValueAtTime(0.84, end - 0.22).linearRampToValueAtTime(0, end);
  b.stop(end);
  return { node: b, start, cross, end };
}

export type Blend = ReturnType<typeof playBlend>;

// Use the actual audio clock. A suspended device must not show false progress.
export function BlendProgress({ blend }: { blend: Blend }) {
  const { t } = useHomeLocale();
  const meter = useRef<HTMLProgressElement>(null);
  useEffect(() => {
    const progress = meter.current!;
    const draw = () => {
      progress.value = Math.max(0, blend.node.context.currentTime - blend.start);
    };
    draw();
    const id = window.setInterval(draw, 80);
    return () => window.clearInterval(id);
  }, [blend]);
  return (
    <div className="blend-progress" dir="ltr">
      <span aria-hidden="true">A</span>
      <progress ref={meter} aria-label={t.blend} max={blend.end - blend.start} />
      <span aria-hidden="true">B</span>
    </div>
  );
}
export default function Player({
  track,
  from,
  alternate,
  setAlternate,
}: {
  track: AudioInfo;
  from?: AudioInfo;
  alternate: boolean;
  setAlternate: (v: boolean) => void;
}) {
  const { t, locale } = useHomeLocale();
  const [mode, changeMode] = useState<'idle' | 'play' | 'paused' | 'blend'>('idle');
  const [clicks, setClicks] = useState(true);
  const [failed, setFailed] = useState(false);
  const [at, seek] = useState(0);
  const [preview, setPreview] = useState<Blend | null>(null);
  const ctx = useRef<AudioContext | null>(null);
  const timing = useRef(0),
    clickBus = useRef<GainNode | null>(null);
  const bpm = alternate ? track.alternateBpm : track.bpm;
  function close() {
    const current = ctx.current;
    ctx.current = null;
    setPreview(null);
    clickBus.current = null;
    if (current) void current.close().catch(() => {});
  }
  function stop() {
    close();
    changeMode('idle');
    seek(0);
  }
  useEffect(() => {
    window.addEventListener('preview-demo', stop);
    return () => {
      window.removeEventListener('preview-demo', stop);
      close();
    };
  }, []);
  useEffect(() => {
    if (mode !== 'play') return;
    let frame = 0;
    function draw() {
      if (!ctx.current) return;
      seek(Math.max(0, ctx.current.currentTime - timing.current));
      frame = requestAnimationFrame(draw);
    }
    draw();
    return () => cancelAnimationFrame(frame);
  }, [mode]);
  async function start(blend = false, offset = 0, speed = bpm) {
    // One transport owns the speakers, including in the two-deck view.
    window.dispatchEvent(new Event('preview-demo'));
    setFailed(false);
    window.dispatchEvent(new Event('stop-demo'));
    window.dispatchEvent(new Event('stop-motif'));
    let ac: AudioContext | undefined;
    try {
      const Ctor = audioContextCtor();
      if (!Ctor) throw new Error();
      ac = new Ctor();
      ctx.current = ac;
      await ac.resume();
      if (ac !== ctx.current) return;
      const now = ac.currentTime + 0.04;
      let node: AudioBufferSourceNode;
      if (blend && from) {
        changeMode('blend');
        const preview = playBlend(ac, from, track, now);
        setPreview(preview);
        node = preview.node;
        trackEvent('transition_play');
      } else {
        changeMode('play');
        const gain = monitor(ac);
        node = source(ac, track, gain);
        timing.current = now - offset;
        const bus = ac.createGain();
        clickBus.current = bus;
        bus.connect(gain);
        bus.gain.value = clicks ? 1 : 0;
        if (speed > 0) {
          const step = 60 / speed;
          for (let d = track.phase % step; d < track.length; d += step) {
            if (d < offset) continue;
            const tick = ac.createOscillator(),
              env = ac.createGain(),
              time = now + d - offset;
            tick.frequency.value = 1220;
            env.gain.setValueAtTime(0.18, time);
            env.gain.exponentialRampToValueAtTime(0.001, time + 0.032);
            tick.connect(env);
            env.connect(bus);
            tick.start(time);
            tick.stop(time + 0.035);
          }
        }
        node.start(now, offset);
        trackEvent('check_play', { clicks: !clicks ? 'off' : speed === track.bpm ? 'primary' : 'alternate' });
      }
      node.onended = () => {
        if (ctx.current === ac) stop();
      };
    } catch {
      if (!ac || ctx.current === ac) {
        stop();
        setFailed(true);
      }
    }
  }
  function pause() {
    if (mode === 'play') {
      close();
      changeMode('paused');
    } else void start(false, mode === 'paused' ? at : 0);
  }
  function count(alt: boolean) {
    if (alt === alternate) return;
    setAlternate(alt);
    if (mode === 'play') void start(false, at, alt ? track.alternateBpm : track.bpm);
  }
  const label = mode === 'play' ? t.pause : mode === 'paused' ? t.resume : t.play;
  return (
    <div className="audition">
      <div className="transport">
        <button className="primary play icon" aria-label={label} title={label} onClick={pause}>
          {mode === 'play' ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        </button>
        <div className="wave-seek" dir="ltr">
          <svg viewBox="0 0 480 54" preserveAspectRatio="none" aria-hidden="true">
            {track.peaks.map((v, i) => (
              <rect
                key={i}
                width="2.6"
                rx="1.2"
                height={v * 52}
                x={i * 4}
                y={27 - v * 26}
                fill={i / track.peaks.length < at / track.length ? 'var(--accent)' : '#a2abf4'}
              />
            ))}
          </svg>
          <input
            type="range"
            aria-label={t.playHeading}
            min="0"
            max={Math.max(0, track.length - 0.01)}
            step=".01"
            value={Math.min(track.length - 0.01, at)}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (mode === 'play' || mode === 'blend') close();
              changeMode('paused');
              seek(n);
            }}
            onPointerUp={(e) => void start(false, Number(e.currentTarget.value))}
          />
        </div>
        <span dir="ltr" className="elapsed">
          {clock(at)} / {clock(track.length)}
        </span>
      </div>
      <p className="muted">
        {interpolate(t.passageLabel, {
          start: num(locale, track.start),
          end: num(locale, track.start + track.length),
        })}
      </p>
      {!!bpm && (
        <div className="bar counts">
          <button
            aria-pressed={clicks}
            onClick={() => {
              if (clickBus.current) clickBus.current.gain.value = clicks ? 0 : 1;
              setClicks(!clicks);
            }}
          >
            <Timer />
            {t.metronome}
          </button>
          <div className="button-group" role="group" aria-label={t.alternateLabel} title={t.alternateHint}>
            <button data-clicks="primary" aria-pressed={!alternate} onClick={() => count(false)}>
              <bdi dir="ltr">{num(locale, track.bpm)} BPM</bdi>
              <small>{t.countNormal}</small>
            </button>
            <button data-clicks="alternate" aria-pressed={alternate} onClick={() => count(true)}>
              <bdi dir="ltr">{num(locale, track.alternateBpm)} BPM</bdi>
              <small>{track.alternateBpm < track.bpm ? t.countHalf : t.countDouble}</small>
            </button>
          </div>
        </div>
      )}
      {from && (
        <div className="bar blend">
          <button onClick={() => (mode === 'blend' ? stop() : void start(true))}>
            <AudioLines />
            {mode === 'blend' ? t.pause : t.blend}
          </button>
          <small>{t.fade}</small>
          {preview && <BlendProgress blend={preview} />}
        </div>
      )}
      {failed && <p role="alert">{t.errorPlayback}</p>}
    </div>
  );
}
export function clock(n: number) {
  return Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0');
}
