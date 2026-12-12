'use client';

import { useEffect, useState } from 'react';
import { Bookmark, Download, Link, Send, Check, MessageCircle, Play, Square } from 'lucide-react';
import {
  type CardSource,
  type Print,
  cardLine,
  pairTitle,
  joinBeats,
  melodyReply,
  keyName,
  token,
  trackEvent,
  wheel,
  sleeves,
  num,
  download,
} from '../../lib/music';
import { useHomeLocale, type HomeStrings } from '../../lib/home-i18n';
import Motif, { useMotifPlayback } from './Motif';
import { Dialog, useLibrary } from './SiteShell';

function label(p: Print, t: HomeStrings) {
  return keyName(wheel.find((n) => n.code === p.code)!.key, t);
}

async function artwork(n: number) {
  const art = new Image();
  art.src = '/records/' + sleeves[n] + '.webp';
  await art.decode();
  return art;
}

async function paint(p: Print, url: string, t: HomeStrings, locale: string) {
  const [qr, art, first] = await Promise.all([
    import('qrcode'),
    artwork(p.art),
    p.previous ? artwork(p.previous.art) : null,
    document.fonts.ready,
  ]);
  const code = await qr.toCanvas(url, {
    width: 228,
    margin: 4,
    color: { dark: '#121838', light: '#ffffff' },
  });
  const paper = document.createElement('canvas');
  paper.width = 1080;
  paper.height = 1350;
  const ctx = paper.getContext('2d')!;
  const colors = ['#3244d0', '#3c36a5', '#15509e'];
  const ink = '#13172b',
    cream = '#f6f7ff';
  const rtl = locale === 'ar' || locale === 'he';
  const question = p.previous ? t.duetQuestion : t.challenge;
  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.fillStyle = cream;
  ctx.fillRect(0, 0, 1080, 1350);
  const accent = colors[p.art];
  ctx.fillStyle = accent;
  ctx.font = 'bold 42px "DM Sans Variable", sans-serif';
  ctx.fillText('TuneBPMKey', 54, 83);
  ctx.textAlign = 'right';
  ctx.fillText(p.previous ? pairTitle(p.previous, p, t) : p.code, 1024, 83, 612);
  ctx.textAlign = 'left';
  // Keep artwork undistorted across portrait diptychs and landscape singles.
  function crop(image: HTMLImageElement, x: number, width: number, height: number) {
    const scale = Math.max(width / image.width, height / image.height);
    const w = width / scale,
      h = height / scale;
    ctx.drawImage(image, (image.width - w) / 2, (image.height - h) / 2, w, h, x, 125, width, height);
  }
  function stats(print: Print, x: number, width: number, large: boolean) {
    ctx.fillStyle = ink;
    ctx.font = '750 ' + (large ? 130 : 76) + 'px "DM Sans Variable", sans-serif';
    ctx.fillText(num(locale, print.bpm) + ' BPM', x - 5, large ? 982 : 925, width);
    ctx.fillStyle = colors[print.art];
    ctx.font = 'bold ' + (large ? 55 : 45) + 'px "DM Sans Variable", sans-serif';
    ctx.fillText(
      '\u2066' + label(print, t) + '\u2069   /   \u2066' + print.code + '\u2069',
      x,
      large ? 1077 : 1008,
      Math.min(672, width),
    );
  }
  if (p.previous && first) {
    if (p.previous.art === p.art) crop(art, 54, 972, 676);
    else {
      crop(first, 54, 480, 676);
      crop(art, 546, 480, 676);
    }
    ctx.fillStyle = ink;
    ctx.strokeStyle = cream;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.arc(540, 463, 59, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(516, 463);
    ctx.lineTo(564, 463);
    ctx.moveTo(545, 444);
    ctx.lineTo(564, 463);
    ctx.lineTo(545, 482);
    ctx.stroke();
    stats(p.previous, 56, 470, false);
    stats(p, 548, 470, false);
  } else {
    crop(art, 54, 972, 700);
    stats(p, 56, 960, true);
  }
  ctx.fillStyle = ink;
  ctx.font = 'bold 45px "DM Sans Variable", sans-serif';
  const words = question.trim().split(' '),
    lines = [''];
  for (const word of words) {
    const i = lines.length - 1,
      next = (lines[i] + ' ' + word).trim();
    if (ctx.measureText(next).width > 710 && i < 2 && lines[i]) lines.push(word);
    else lines[i] = next;
  }
  if (rtl) {
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
  }
  const baseline = p.previous ? 1116 : lines.length === 3 ? 1126 : 1173;
  lines.forEach((line, i) => ctx.fillText(line, rtl ? 766 : 56, baseline + i * 56, 710));
  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.font = '500 34px "DM Sans Variable", sans-serif';
  ctx.fillText(new URL(url).host, 56, 1292, 700);
  ctx.drawImage(code, 798, 1070);
  return new Promise<Blob>((resolve, reject) =>
    paper.toBlob((b) => (b ? resolve(b) : reject()), 'image/png'),
  );
}

type Props = {
  print: Print;
  from: Print | null;
  reply: boolean;
  onClose: () => void;
  paired?: boolean;
  compose?: boolean;
  source: CardSource;
  entry: string;
};

export default function Postcard({ print, from, reply, onClose, paired, compose, source, entry }: Props) {
  const { t, locale, href } = useHomeLocale();
  const { saved, toggle, unavailable } = useLibrary();
  const mood = useMotifPlayback();
  const [actedOn, setActedOn] = useState('');
  const [include, setInclude] = useState(reply || !!print.previous || !!paired);
  const [art, choose] = useState(print.art);
  const [png, setPng] = useState<{ blob: Blob; url: string; forLink: string } | null>(null);
  const [failed, fail] = useState(false);
  const [copied, setCopied] = useState<{ url: string; caption: boolean } | null>(null);
  const [manual, setManual] = useState<{ url: string; value: string } | null>(null);
  const { bpm, code } = compose && from ? melodyReply(from, art) : print;
  const bare = { bpm, code, art };
  const picked: Print = from && include ? joinBeats(from, bare) : bare;
  const { previous } = picked;
  const pair = !!previous;
  const isSaved = saved.includes(token(picked));
  const question = cardLine(picked, t);
  const url = location.origin + href('/studio/') + '#mix=' + token(picked);
  const native = typeof navigator.share === 'function';
  const titles = [t.warm, t.moon, t.fresh];
  const idea = compose ? titles[art] + ' · ' : '';
  const pulse = num(locale, picked.bpm) + ' BPM · ' + picked.code;
  const invitation = idea + pulse + '\n' + question + '\n' + t.replyInvite;
  const message = invitation + '\n' + url;
  // Never share a stale image or stale confirmation while a new cover renders.
  const ready = png?.forLink === url ? png : null;
  const alt = (p: Print) => num(locale, p.bpm) + ' BPM · ' + label(p, t) + ' · ' + p.code;
  useEffect(() => {
    let stale = false,
      src = '';
    setPng(null);
    fail(false);
    setCopied(null);
    setManual(null);
    setActedOn('');
    paint(picked, url, t, locale)
      .then((blob) => {
        if (!stale) {
          src = URL.createObjectURL(blob);
          setPng({ blob, url: src, forLink: url });
        }
      })
      .catch(() => {
        if (!stale) fail(true);
      });
    return () => {
      stale = true;
      if (src) URL.revokeObjectURL(src);
    };
  }, [url, locale, t]);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(null), 2500);
    return () => clearTimeout(id);
  }, [copied]);
  function event(action: string, fields: Record<string, string | boolean> = {}) {
    trackEvent(action, { pair, reply, entry, source, ...fields });
  }
  async function copy(caption: boolean) {
    const value = caption ? message : url;
    try {
      await navigator.clipboard.writeText(value);
      setCopied({ url, caption });
      setManual(null);
      setActedOn(url);
      event('invite_copy', { caption });
    } catch {
      setManual({ url, value });
      event('invite_copy_fallback', { caption });
    }
  }
  async function send() {
    try {
      const data: ShareData = { title: 'TuneBPMKey', text: invitation, url };
      if (ready && navigator.canShare) {
        const files = [new File([ready.blob], 'TuneBPMKey.png', { type: ready.blob.type })];
        if (navigator.canShare({ ...data, files })) data.files = files;
      }
      window.dispatchEvent(new Event('stop-motif'));
      await navigator.share(data);
      setManual(null);
      setActedOn(url);
      event('invite_shared', { image: !!data.files });
    } catch (e) {
      // A cancelled share must not touch the clipboard or count as a send.
      if ((e as Error)?.name !== 'AbortError') {
        setManual({ url, value: message });
        event('invite_share_fallback');
      }
    }
  }
  const showCopied = (caption: boolean) => copied?.url === url && copied.caption === caption;
  return (
    <Dialog title={pair ? (compose && !reply ? t.makeCard : t.duet) : t.share} onClose={onClose}>
      <div className={'postcard' + (compose ? ' composing' : '')}>
        {ready ? (
          <img
            src={ready.url}
            alt={(previous ? alt(previous) + ' → ' : '') + alt(picked) + ' — ' + question}
          />
        ) : failed ? (
          <p role="alert">{t.imageError}</p>
        ) : (
          <div className="card-loading" aria-busy />
        )}
        {compose && <p className="melody-lead">{t.replyLead}</p>}
        <div className="actions swatches" role="group" aria-label={t.style}>
          {sleeves.map((src, i) => (
            <button
              key={src}
              aria-pressed={i === art}
              aria-label={
                compose ? titles[i] + ' · ' + (art === i && mood.active ? t.pause : t.play) : titles[i]
              }
              onClick={() => {
                if (compose && from) {
                  const { bpm, code, art } = melodyReply(from, i);
                  void mood.play({ bpm, code, art }, 'mood');
                }
                choose(i);
                event('card_style', { compose: !!compose });
              }}
            >
              <img alt="" src={'/records/' + src + '-sm.webp'} />
              {compose ? (
                art === i && mood.active ? (
                  <Square fill="currentColor" />
                ) : (
                  <Play fill="currentColor" />
                )
              ) : (
                art === i && <Check />
              )}
              {compose && <span>{titles[i]}</span>}
            </button>
          ))}
        </div>
        {mood.failed && <p role="alert">{t.errorPlayback}</p>}
        {from && (
          <label className="include-track">
            <input type="checkbox" checked={include} onChange={(e) => setInclude(e.target.checked)} />
            {t.duetInclude}
          </label>
        )}
        <div className="actions card-preview">
          <Motif print={picked} entry="editor" />
          <button
            className="icon"
            aria-label={isSaved ? t.saved : t.saveCard}
            title={isSaved ? t.saved : t.saveCard}
            aria-pressed={isSaved}
            onClick={() => toggle(picked, 'editor')}
          >
            <Bookmark fill={isSaved ? 'currentColor' : 'none'} />
            {isSaved ? t.saved : t.saveCard}
          </button>
        </div>
        {unavailable && <p role="alert">{t.saveFail}</p>}
        <p className="muted">{t.shareHint}</p>
        <div className="card-actions">
          {actedOn === url && !isSaved && !unavailable && !manual && (
            <div className="return-prompt">
              <span>{t.keepHint}</span>
              <button type="button" onClick={() => toggle(picked, 'after_share')}>
                <Bookmark />
                {t.save}
              </button>
            </div>
          )}
          {manual?.url === url && (
            <textarea
              readOnly
              value={manual.value}
              aria-label={t.link}
              onFocus={(e) => e.target.select()}
              autoFocus
            />
          )}
          <div className="actions">
            {native ? (
              <button className="primary" onClick={send}>
                <Send />
                {t.send}
              </button>
            ) : (
              <button className="primary" onClick={() => void copy(true)}>
                {showCopied(true) ? <Check /> : <MessageCircle />}
                {showCopied(true) ? t.copied : t.copyInvite}
              </button>
            )}
            <button onClick={() => void copy(false)}>
              {showCopied(false) ? <Check /> : <Link />}
              {showCopied(false) ? t.copied : t.link}
            </button>
            <button
              disabled={!ready}
              onClick={() => {
                if (ready) {
                  download(ready.blob, 'TuneBPMKey-' + token(picked) + '.png');
                  setActedOn(url);
                  event('card_download');
                }
              }}
            >
              <Download />
              {t.image}
            </button>
          </div>
          <span className="sr-only" role="status">
            {copied?.url === url ? t.copied : ''}
          </span>
        </div>
      </div>
    </Dialog>
  );
}
