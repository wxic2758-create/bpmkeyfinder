import { useEffect, useRef, useState } from 'react';
import type { MeasurementResult } from '../../lib/audio-analyzer';
import { useHomeLocale } from '../../lib/home-i18n';
import { formatKey, notation, observe } from '../../lib/studio';
import { studio } from '../../locales/studio';

function returnLink() {
  // In isolated reviews the recipient must get the same build. Never relay a
  // user-supplied URL, query, fragment, file name or result.
  if (process.env.NEXT_PUBLIC_BUILD_ENV !== 'production' && typeof window !== 'undefined') {
    const { hostname, origin, protocol } = window.location;
    if (hostname === '127.0.0.1' || hostname === 'localhost' ||
      (protocol === 'https:' && /^[a-z0-9-]+\.wxic2758\.workers\.dev$/.test(hostname))) {
      return origin + '/#mix-note';
    }
  }
  return 'https://tunebpmkey.com/#mix-note';
}
const covers = ['#4054ff', '#ff966d', '#b8ef66'];
const moods = {
  en: ['Midnight', 'Sunset', 'Daylight'],
  'zh-CN': ['午夜', '日落', '晴昼'],
  'zh-TW': ['午夜', '日落', '晴晝'],
};
type Track = Pick<MeasurementResult, 'bpm' | 'key'>;

function render(canvas: HTMLCanvasElement, tracks: Track[], cover: number, mood: string,
    labels: {title: string; estimate: string; invitation: string; key: (value: string) => string}) {
  const c = canvas.getContext('2d');
  if (!c) throw new Error();
  const ink = '#101329';
  const paper = '#f6f5ef';
  const color = covers[cover];
  function text(value: string, x: number, y: number, size: number, fill = ink, max = 940) {
    c!.font = 'bold ' + size + 'px Arial, sans-serif';
    c!.fillStyle = fill;
    c!.fillText(value, x, y, max);
  }
  c.fillStyle = paper;
  c.fillRect(0,0,1080,1200);
  c.fillStyle = color;
  c.fillRect(0,0,1080,460);
  for (let i = 0; i < 2; i++) {
    const x = 715 + i * 215, y = 245 - i * 70;
    c.beginPath(); c.arc(x,y,182,0,Math.PI*2); c.fillStyle = ink; c.fill();
    for (let r = 70; r < 182; r += 7) {
      c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.strokeStyle = '#454762'; c.lineWidth = 2; c.stroke();
    }
    c.beginPath(); c.arc(x,y,59,0,Math.PI*2); c.fillStyle = i ? '#c5fb74' : paper; c.fill();
    c.beginPath(); c.arc(x,y,8,0,Math.PI*2); c.fillStyle = ink; c.fill();
  }
  const onColor = cover === 0 ? paper : ink;
  text('TuneBPMKey',60,95,50,onColor);
  text(labels.title,54,325,106,onColor,470);
  text(mood || (tracks.length === 2 ? 'A  /  B' : 'A  /  01'),60,407,40,onColor);
  text(labels.estimate,60,552,36);
  tracks.forEach(({bpm,key},i) => {
    const y = tracks.length === 1 ? 832 : 727 + i*213;
    text(i ? 'B' : 'A',60,y,45,'#4054ff');
    text(bpm ? bpm + ' BPM' : '— BPM',145,y,91,ink,403);
    text(labels.key(key),580,y,80,ink,362);
    text(notation(key),963,y,35,ink,91);
  });
  c.fillStyle = ink;
  c.fillRect(60,1040,960,3);
  text(labels.invitation,60,1110,45);
  const host = new URL(returnLink()).host;
  text(host,60,1161,35,'#4054ff',960);
}

export default function MixCard({ a,b }: { a: Track; b: Track | null }) {
  const { locale, t } = useHomeLocale();
  const labels = studio(locale);
  const url = returnLink();
  const trigger = useRef<HTMLButtonElement>(null);
  const ref = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [open, setOpen] = useState(false);
  const [cover, setCover] = useState<number | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<'copied'|'canceled'|'failed'|'renderError'|'errorCopy'|null>(null);
  const colors = locale === 'zh-CN' || locale === 'zh-TW' ? moods[locale] : moods.en;
  const mood = cover === null ? '' : colors[cover];
  const localizedKey = (key: string) => formatKey(key, t.major, t.minor, t.keyUnclear);
  const summary = (b ? [a,b] : [a]).map(({ bpm,key }, i) =>
    [i ? 'B' : 'A', bpm ? bpm+' BPM' : t.bpmUnclear, localizedKey(key), notation(key)].filter(Boolean).join(' · ')).join('\n');
  const text = [labels.mix, mood, t.estimate].filter(Boolean).join(' / ') + '\n' + summary + '\n' + t.invitation;
  useEffect(() => {
    let live = true;
    if (!open) return;
    setFile(null); setStatus(null);
    try {
      render(canvas.current!, b ? [a,b] : [a], cover ?? 0, mood, {
        title: labels.mix,
        estimate: t.estimate + '   /   ' + labels.check,
        invitation: t.invitation,
        key: localizedKey,
      });
      canvas.current!.toBlob(blob => {
        if (!live) return;
        if (!blob) { setStatus('renderError'); return; }
        setFile(new File([blob], 'TuneBPMKey.png', {type:'image/png'}));
        observe('preview');
      }, 'image/png');
    } catch { setStatus('renderError'); }
    return () => { live = false; };
  }, [open,a,b,cover,mood,t,labels]);

  function download() {
    if (!file) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    observe('download_requested');
  }
  async function share() {
    if (!file || !navigator.share) return;
    try {
      const payload: ShareData = { text, url };
      if (navigator.canShare?.({files:[file],text,url})) payload.files = [file];
      observe('share_open');
      await navigator.share(payload);
      setStatus(null);
    } catch (error) {
      const canceled = error instanceof DOMException && error.name === 'AbortError';
      setStatus(canceled ? 'canceled' : 'failed');
      observe(canceled ? 'share_cancel' : 'share_error');
    }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(text + ' ' + url); setStatus('copied'); observe('copy_text'); }
    catch { setStatus('errorCopy'); }
  }
  return <div className="mix-note">
    <button type="button" ref={trigger} className="preview" onClick={() => {setOpen(true);ref.current?.showModal();}}>
      <span className="disc-icon" aria-hidden="true"/>{t.preview}
    </button>
    <dialog ref={ref} aria-labelledby="note-title" onClose={() => {setOpen(false); setFile(null);setCover(null); trigger.current?.focus({ preventScroll: true });}}>
      <div className="note-head"><h2 id="note-title">{labels.mix}</h2>
        <button type="button" className="plain" onClick={() => ref.current?.close()}>{t.close} ×</button>
      </div>
      {open && <>
        <canvas ref={canvas} width={1080} height={1200} dir="ltr" role="img" aria-label={text}/>
        <p>{labels.privacy}</p>
        <div role="group" className="swatches" aria-label={labels.color}>
          {colors.map((name,i) => <button key={name} type="button" aria-pressed={cover===i} onClick={() => {setFile(null);setCover(cover===i ? null : i);}}>
            <i style={{backgroundColor:covers[i]}}/>{name}
          </button>)}
        </div>
        <div className="exports">
          {typeof navigator.share === 'function' && <button className="primary" type="button" disabled={!file} onClick={share}>{t.share}</button>}
          <button type="button" disabled={!file} onClick={download}>{t.export}</button>
          <button type="button" onClick={copy}>{t.copyText}</button>
        </div>
        <p role="status">{status && (status === 'copied' || status === 'errorCopy' ? t[status] : labels[status])}</p>
        <p dir="auto" className="select-text">{text} {url}</p>
      </>}
    </dialog>
  </div>;
}
