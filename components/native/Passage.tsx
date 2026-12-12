import { useEffect, useRef } from 'react';
import type { DecodedAudio } from '../../lib/audio-analyzer';

export type Clock = { ctx: AudioContext; start: number };

export function Passage({ audio, clock, moving }: {
  audio: DecodedAudio; clock: Clock | null; moving: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const cursor = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = getComputedStyle(canvas).color;
    const step = audio.length / 160;
    const peaks = Array.from({ length: 160 }, (_, col) => {
      let peak = 0;
      for (const channel of audio.channels)
        for (let i = Math.floor(col * step); i < Math.floor((col + 1) * step); i++)
          peak = Math.max(peak, Math.abs(channel[i]));
      return peak;
    });
    const max = Math.max(...peaks, .000001);
    peaks.forEach((peak, i) => ctx.fillRect(i * 6, 60 - 56 * peak / max, 4, 112 * peak / max));
  }, [audio]);
  useEffect(() => {
    let frame = 0;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    function tick() {
      if (!cursor.current || !clock) return;
      const elapsed = Math.max(0, clock.ctx.currentTime - clock.start);
      const seconds = reduced.matches ? Math.floor(elapsed) : elapsed;
      cursor.current.style.left = Math.min(100, 100 * seconds / audio.duration) + '%';
      if (moving) frame = requestAnimationFrame(tick);
    }
    tick();
    return () => cancelAnimationFrame(frame);
  }, [audio, moving, clock]);
  return <div className="trace" dir="ltr" aria-hidden="true">
    <canvas width={960} height={120} ref={ref}/>
    {clock && <span ref={cursor}/>}
  </div>;
}
