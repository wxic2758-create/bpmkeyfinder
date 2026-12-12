'use client';

import { useState, useRef, useEffect, type DragEvent } from 'react';
import {
  ArrowDownToLine,
  ArrowUp,
  ArrowUpRight,
  Bookmark,
  Check,
  CircleAlert,
  Copy,
  FileAudio2,
  FolderOpen,
  ListMusic,
  LoaderCircle,
  Music2,
  Pause,
  Play,
  Plus,
  RotateCw,
  Share2,
  ShieldCheck,
  Sparkles,
  UserRoundCheck,
  X,
} from 'lucide-react';
import { useHomeLocale, interpolate, type HomeStringKey } from '../../lib/home-i18n';
import { analyze, type AudioInfo, type Input } from '../../lib/read-audio';
import {
  auditionCost,
  pairTitle,
  camelot,
  compatible,
  csv,
  demos,
  download,
  keyName,
  joinBeats,
  num,
  sleeves,
  token,
  trackEvent,
  transition,
  wheel,
  type Print,
} from '../../lib/music';
import { Dialog, useLibrary } from './SiteShell';
import Tools from './Tools';
import Motif from './Motif';
import Postcard from './Postcard';
import Player, { clock } from './Player';
import QuickPair from './QuickPair';
import FilePrompt from './FilePrompt';
import KeyCheck from './KeyCheck';
import { ContinueMix, MelodyButton, openCard } from './Relay';

export type Row = Input & { id: number; result?: AudioInfo; message?: HomeStringKey; alternate?: boolean };
const limit = 12;
type TrackOrder = 'added' | 'tempo-up' | 'tempo-down' | 'key-up' | 'key-down';
function sortedTracks(rows: Row[], order: TrackOrder) {
  if (order === 'added') return rows;
  function sortKey(item: Row) {
    if (!item.result) return 0;
    if (order.startsWith('tempo')) return item.alternate ? item.result.alternateBpm : item.result.bpm;
    const code = camelot(item.result.key);
    return code ? parseInt(code, 10) * 2 + Number(code.endsWith('B')) : 0;
  }
  return [...rows].sort((a, b) => {
    const x = sortKey(a),
      y = sortKey(b);
    // Unknown measurements and failures stay at the end in both directions.
    if (!x || !y) return Number(!x) - Number(!y);
    return order.endsWith('up') ? x - y : y - x;
  });
}
function printOf(row: Row): Print | null {
  const r = row.result;
  if (!r?.bpm || !camelot(r.key)) return null;
  return { bpm: row.alternate ? r.alternateBpm : r.bpm, code: camelot(r.key), art: row.art };
}
function Vinyl() {
  const heights = Array.from({ length: 74 }, (_, i) => {
    const x = i * 0.134;
    return (
      4 +
      Math.round(
        (Math.abs(Math.sin(x * 1.45)) * 0.48 + Math.sin(x * 2.7) * 0.22 + 0.45) ** 2 *
          (24 + Math.sin(x * 14) * 17 + Math.cos(x * 8) * 10) *
          Math.min(i / 9, 1),
      )
    );
  });
  const wave = (
    <svg viewBox="0 0 370 72" preserveAspectRatio="none" height="62" aria-hidden="true">
      {heights.map((n, i) => (
        <rect key={i} x={i * 5} width="2.7" rx="1.3" height={n} y={36 - n / 2} />
      ))}
    </svg>
  );
  return (
    <div className="artwork" aria-hidden="true">
      {wave}
      <div className="record">
        <i />
        <span>
          <ArrowUp strokeWidth={2.6} />
        </span>
      </div>
      {wave}
    </div>
  );
}
function Samples({ pick }: { pick: (n: number) => void }) {
  const { t } = useHomeLocale();
  const [playing, setPlaying] = useState(-1),
    [error, setError] = useState(false);
  const current = useRef<HTMLAudioElement | null>(null);
  function stop() {
    if (current.current) {
      current.current.pause();
      current.current = null;
    }
    setPlaying(-1);
  }
  useEffect(() => {
    window.addEventListener('stop-demo', stop);
    return () => {
      window.removeEventListener('stop-demo', stop);
      current.current?.pause();
    };
  }, []);
  async function preview(i: number) {
    stop();
    setError(false);
    if (playing === i) return;
    window.dispatchEvent(new Event('stop-motif'));
    window.dispatchEvent(new Event('preview-demo'));
    const audio = new Audio('/records/' + sleeves[i] + '.mp3');
    current.current = audio;
    setPlaying(i);
    audio.onended = () => {
      if (current.current === audio) stop();
    };
    try {
      await audio.play();
      trackEvent('demo_play');
    } catch {
      if (current.current === audio) {
        setError(true);
        stop();
      }
    }
  }
  return (
    <section className="samples" aria-labelledby="examples">
      <div className="sample-heading">
        <h2 id="examples">{t.listen}</h2>
        <p>{t.listenLead}</p>
      </div>
      <div className="albums">
        {demos.map(({ title, style, art }) => (
          <article className="album" key={title}>
            <button
              className="cover"
              aria-label={(playing === art ? t.pause : t.play) + ' · ' + title}
              onClick={() => void preview(art)}
            >
              <img width="70" height="70" src={'/records/' + sleeves[art] + '-sm.webp'} alt="" />
              <span>{playing === art ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</span>
            </button>
            <button
              className="album-info"
              onClick={() => {
                stop();
                pick(art);
              }}
              title={t.analyze}
            >
              <span dir="ltr">
                <strong>{title}</strong>
                <small>{style}</small>
              </span>
              <i className="sr-only">{t.analyze}</i>
              <ArrowUpRight />
            </button>
          </article>
        ))}
      </div>
      {error && <p role="alert">{t.errorPlayback}</p>}
    </section>
  );
}
function TempoGap({ base, pick, inline = false }: { base: Print; pick: Print; inline?: boolean }) {
  const { t, locale } = useHomeLocale();
  const { relation, count, change, gap, normalized } = transition(base, pick);
  if (inline && count === 1) return null;
  const pct = new Intl.NumberFormat(locale, {
    style: 'percent',
    signDisplay: 'exceptZero',
    maximumFractionDigits: 1,
  }).format(change / 100);
  return (
    <p className={'tempo-gap' + (inline ? ' inline-tempo' : '')} aria-live={inline ? 'off' : 'polite'}>
      {inline && (
        <bdi dir="ltr">
          B · {num(locale, pick.bpm)} {count === 2 ? '× 2' : '÷ 2'} = {num(locale, normalized)} BPM ·{' '}
        </bdi>
      )}
      <span>
        {t.beatGap} <bdi dir="ltr">{num(locale, gap, true)} BPM</bdi>
      </span>
      {' · '}
      {Math.abs(change) > 8 || relation === 'contrast'
        ? t.cut
        : Math.abs(change) < 0.05
          ? t.aligned
          : interpolate(t.adjust, { percent: pct })}
    </p>
  );
}
function Comparison({ base, pick }: { base: Print; pick: Print }) {
  const { t, locale } = useHomeLocale();
  const { relation, count, normalized } = transition(base, pick);
  return (
    <div className="comparison">
      <div className="bar">
        <strong>
          {t[relation]}
          {relation === 'related' && base.code.slice(0, -1) === pick.code.slice(0, -1)
            ? ' · ' + t.relative
            : ''}
        </strong>
        <bdi dir="ltr">
          {num(locale, base.bpm)} · {base.code} → {num(locale, pick.bpm)}
          {count !== 1 && (count === 2 ? ' ×2' : ' ×½') + ' = ' + num(locale, normalized)} · {pick.code}
        </bdi>
      </div>
      <TempoGap base={base} pick={pick} />
    </div>
  );
}
function Result({
  row,
  rows,
  busy,
  retry,
  onAlt,
  mixFrom,
  slot,
  remove,
  resetReply,
}: {
  slot?: 'A' | 'B';
  remove?: () => void;
  resetReply?: () => void;
  mixFrom?: number;
  row: Row;
  rows: Row[];
  busy: boolean;
  retry: (at?: number) => void;
  onAlt: (v: boolean) => void;
}) {
  const { t, locale } = useHomeLocale();
  const { saved, toggle, reference, invited, unavailable } = useLibrary();
  const [sharing, setSharing] = useState(false);
  const [showWheel, setShowWheel] = useState(false);
  const [hearingKey, checkKey] = useState(false);
  const [copy, setCopy] = useState<'copied' | 'errorCopy' | null>(null);
  const [baseId, setBaseId] = useState<number | undefined>(mixFrom);
  const r = row.result!,
    key = keyName(r.key, t),
    p = printOf(row);
  const [position, setPosition] = useState(r.start);
  const others = rows.filter((o) => o.id !== row.id && printOf(o));
  if (p) others.sort((a, b) => auditionCost(printOf(a)!, p) - auditionCost(printOf(b)!, p));
  const from = others.find((o) => o.id === baseId) ?? others[0];
  const other = slot === 'A' ? null : (reference ?? (from ? printOf(from) : null));
  const bpm = row.alternate ? r.alternateBpm : r.bpm;
  const isSaved = p && saved.includes(token(p));
  const source = row.file ? 'upload' : 'sample';
  const entry = slot ? 'deck_' + slot.toLowerCase() : invited ? 'reply' : reference ? 'saved_next' : 'studio';
  const connected = !!(p && reference);
  const answering = connected && invited;
  function showCard() {
    openCard(source, entry, connected, answering);
    setSharing(true);
  }
  useEffect(() => {
    setCopy(null);
  }, [locale, bpm]);
  useEffect(() => {
    if (!copy) return;
    const timer = setTimeout(() => setCopy(null), 2200);
    return () => clearTimeout(timer);
  }, [copy]);
  async function copyResult() {
    try {
      await navigator.clipboard.writeText(
        [bpm ? num(locale, bpm) + ' BPM' : t.bpmUnclear, key, camelot(r.key)].filter(Boolean).join(' · '),
      );
      setCopy('copied');
      trackEvent('result_copy');
    } catch {
      setCopy('errorCopy');
    }
  }
  return (
    <div className="result-layout">
      {p && reference && (
        <section className="reply-panel" aria-label={t.duet} data-clarity-mask="true">
          <div className="reply-summary">
            <div className="reply-covers" aria-hidden="true">
              {[reference.art, p.art].map((art, i) => (
                <img key={i} width="56" height="56" src={'/records/' + sleeves[art] + '-sm.webp'} alt="" />
              ))}
            </div>
            <div>
              <h2>{pairTitle(reference, p, t)}</h2>
              <bdi dir="ltr">
                {num(locale, reference.bpm)} · {reference.code} → {num(locale, p.bpm)} · {p.code}
              </bdi>
            </div>
          </div>
          <div className="reply-actions">
            <button className="primary reply-cta" onClick={showCard}>
              <Share2 />
              {answering ? t.answer : t.sharePair}
            </button>
            <button className="text-btn" onClick={resetReply} disabled={busy}>
              {t.reset}
            </button>
          </div>
          <Motif print={joinBeats(reference, p)} entry="result" />
        </section>
      )}
      <div className="result-head bar">
        <div>
          {slot ? (
            <span className="deck-id">{slot}</span>
          ) : (
            <img src={'/records/' + sleeves[row.art] + '-sm.webp'} alt="" />
          )}
          <span>
            {!slot && <small>{t.resultHeading}</small>}
            <bdi>{row.name}</bdi>
          </span>
        </div>
        {p && (
          <button className="save" title={t.saveHint} aria-pressed={!!isSaved} onClick={() => toggle(p)}>
            <Bookmark fill={isSaved ? 'currentColor' : 'none'} />
            {isSaved ? t.saved : t.save}
          </button>
        )}
        {remove && (
          <button
            className="icon remove-one"
            aria-label={t.remove + ' ' + row.name}
            onClick={remove}
            disabled={busy}
          >
            <X />
          </button>
        )}
      </div>
      {unavailable && <p role="alert">{t.saveFail}</p>}
      <div className="tool-metrics">
        <div className="metric">
          <span>{t.bpmLabel}</span>
          <div>
            <strong>{bpm ? num(locale, bpm) : t.bpmUnclear}</strong>
            {!!bpm && <small>BPM</small>}
          </div>
        </div>
        <div className="metric">
          <span>{t.keyLabel}</span>
          {camelot(r.key) ? (
            <button
              type="button"
              className="result-key check-key"
              aria-haspopup="dialog"
              title={t.checkKey}
              onClick={() => checkKey(true)}
            >
              <strong>
                <bdi>{key}</bdi>
              </strong>
              <small>
                <Music2 />
                {t.hearChord}
              </small>
            </button>
          ) : (
            <strong>{t.keyUnclear}</strong>
          )}
        </div>
        <div className="metric">
          <span>Camelot</span>
          {camelot(r.key) ? (
            <button
              type="button"
              className="result-key"
              title={t.wheelTitle}
              aria-label={camelot(r.key) + ' · ' + t.wheelTitle}
              onClick={() => setShowWheel(true)}
            >
              <strong>{camelot(r.key)}</strong>
              <ArrowUpRight />
            </button>
          ) : (
            <strong>—</strong>
          )}
        </div>
      </div>
      {p && !slot && (
        <div className="match-row">
          {t.matches}
          {compatible(p.code).map((k) => (
            <span key={k.code}>
              <bdi>
                {k.code} · {keyName(k.key, t)}
              </bdi>
            </span>
          ))}
        </div>
      )}
      {p && other && !slot && (
        <>
          {!reference && (
            <label className="base-select">
              {t.target}
              <select value={from.id} onChange={(e) => setBaseId(+e.target.value)}>
                {others.map((o) => (
                  <option value={o.id} key={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Comparison base={other} pick={p} />
        </>
      )}
      <Player
        key={reference ? 'invite' : (from?.id ?? 'solo')}
        track={r}
        from={!slot && !reference && p ? from?.result : undefined}
        alternate={!!row.alternate}
        setAlternate={onAlt}
      />
      {slot === 'B' && other && p && <TempoGap base={other} pick={p} inline />}
      <div className="actions result-actions">
        {p && !connected && (
          <button className="primary" onClick={showCard}>
            <Share2 />
            {slot && rows.length > 1 ? interpolate(t.shareOnly, { slot }) : t.share}
          </button>
        )}
        <button onClick={copyResult}>
          {copy === 'copied' ? <Check /> : <Copy />}
          {copy === 'copied' ? t.copied : t.copy}
        </button>
        {r.duration <= 16.05 && (
          <button disabled={busy} onClick={() => retry()}>
            <RotateCw />
            {t.reanalyze}
          </button>
        )}
      </div>
      {copy === 'errorCopy' && <p role="alert">{t.errorCopy}</p>}
      {r.duration > 16.05 && (
        <details className="passage">
          <summary>{t.again}</summary>
          <div className="bar">
            <span dir="ltr">
              {clock(position)} – {clock(position + 16)}
            </span>
            <input
              type="range"
              aria-label={t.again}
              dir="ltr"
              min={0}
              max={r.duration - 16}
              step={0.01}
              value={position}
              onChange={(e) => setPosition(+e.target.value)}
            />
            <button disabled={busy} onClick={() => retry(position)}>
              {t.reanalyze}
            </button>
          </div>
        </details>
      )}
      {p && sharing && (
        <Postcard
          print={p}
          from={slot ? null : other}
          source={source}
          entry={entry}
          paired={connected}
          reply={answering}
          onClose={() => setSharing(false)}
        />
      )}
      {hearingKey && (
        <Dialog title={t.checkKey} onClose={() => checkKey(false)}>
          <KeyCheck track={r} />
        </Dialog>
      )}
      {showWheel && (
        <Dialog title={t.wheelTitle} onClose={() => setShowWheel(false)}>
          <Tools mode="wheel" embedded initialCode={camelot(r.key)} />
        </Dialog>
      )}
    </div>
  );
}

export default function Analyzer() {
  const { t, locale, currentPath, openView } = useHomeLocale();
  const { reference, setReference, invited, setCandidate } = useLibrary();
  const [rows, setRows] = useState<Row[]>([]),
    [active, select] = useState(0);
  const [mixFrom, setMixFrom] = useState<number>();
  const [order, setOrder] = useState<TrackOrder>('added');
  const [showReferenceCard, setShowReferenceCard] = useState(false);
  const [drag, highlight] = useState(false);
  const [busy, running] = useState(false);
  const [error, notify] = useState<HomeStringKey | null>(null);
  const input = useRef<HTMLInputElement>(null),
    counter = useRef(0);
  const replacing = useRef<number | null>(null);
  const queue = useRef<HTMLDivElement>(null);
  const cancel = useRef<AbortController | null>(null);
  const deck = useRef<HTMLElement>(null);
  const row = rows.find((item) => item.id === active) ?? rows[0];
  const ordered = sortedTracks(rows, order);
  const done = ordered.filter((x) => x.result);
  const selected = row && printOf(row);
  const next =
    selected && !reference && !busy
      ? rows
          .filter((item) => item !== row && printOf(item))
          .sort((a, b) => auditionCost(selected, printOf(a)!) - auditionCost(selected, printOf(b)!))[0]
      : null;
  const state = !row
    ? 'idle'
    : row.result
      ? 'success'
      : row.message === 'pending' && !busy
        ? 'ready'
        : busy && ['decoding', 'measuring', 'pending'].includes(row.message!)
          ? 'running'
          : 'error';
  useEffect(() => () => cancel.current?.abort(), []);
  useEffect(() => {
    const picker = input.current!;
    const reset = () => {
      replacing.current = null;
      picker.multiple = true;
    };
    picker.addEventListener('cancel', reset);
    return () => picker.removeEventListener('cancel', reset);
  }, []);
  function reveal() {
    requestAnimationFrame(() => {
      const el = deck.current;
      if (
        el &&
        (reference ||
          el.getBoundingClientRect().top < 0 ||
          el.getBoundingClientRect().top > innerHeight * 0.3)
      )
        el.scrollIntoView({ block: 'start' });
    });
  }
  function update(id: number, patch: Partial<Row>) {
    setRows((old) => old.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }
  function stop() {
    cancel.current?.abort();
    cancel.current = null;
    running(false);
    setRows((old) =>
      old.map((r) =>
        r.message === 'decoding' || r.message === 'measuring' ? { ...r, message: 'pending' } : r,
      ),
    );
  }
  async function run(list: Row[], position?: number) {
    const control = new AbortController();
    cancel.current?.abort();
    cancel.current = control;
    running(true);
    notify(null);
    for (const item of list) {
      update(item.id, { message: 'decoding', result: undefined, alternate: false });
      try {
        const result = await analyze(
          item,
          control.signal,
          () => update(item.id, { message: 'measuring' }),
          position,
        );
        if (control.signal.aborted) return;
        update(item.id, { message: undefined, result });
        if (invited && result.bpm && camelot(result.key))
          trackEvent('invite_match', {
            source: item.file ? 'upload' : 'sample',
            entry: 'analysis',
            pair: !!reference?.previous,
          });
      } catch (e) {
        if (control.signal.aborted) return;
        const key = (e as Error)?.message;
        update(item.id, {
          message: /^error[A-Z]/.test(key) && Object.hasOwn(t, key) ? (key as HomeStringKey) : 'errorMeasure',
        });
      }
    }
    running(false);
    cancel.current = null;
  }
  function add(files: Input[], replaceId: number | null = null) {
    if (!files.length) return;
    const at = rows.findIndex((item) => item.id === replaceId);
    const keep = at >= 0 ? rows.filter((r) => r.id !== replaceId) : rows.filter((r) => r.result);
    if (keep.length + files.length > limit) {
      notify('errorMultiple');
      reveal();
      return;
    }
    window.dispatchEvent(new Event('stop-motif'));
    window.dispatchEvent(new Event('stop-demo'));
    const fresh = files.map((x) => ({ ...x, id: ++counter.current, message: 'pending' as const }));
    if (currentPath === '/' && keep.length + fresh.length > 2) {
      openView('/studio/');
      trackEvent('studio_open', { source: 'batch' });
    }
    setMixFrom(selected ? row.id : undefined);
    const updated = [...keep];
    updated.splice(at >= 0 ? at : keep.length, 0, ...fresh);
    setRows(updated);
    select(currentPath === '/' && fresh.length === 2 ? fresh[1].id : fresh[0].id);
    void run(fresh);
    reveal();
  }
  function chooseFile(replace?: Row) {
    if (!input.current) return;
    replacing.current = replace?.id ?? null;
    input.current.multiple = !replace;
    input.current.click();
  }
  function pick(list: FileList, id: number | null = null) {
    add(
      Array.from(list, (file, i) => ({
        file,
        name: file.name,
        art: ((reference ? reference.art + 1 : 0) + rows.length + i) % sleeves.length,
      })),
      id,
    );
  }
  function sample(n: number) {
    add([{ name: demos[n].title, art: n }]);
  }
  function onDrop(e: DragEvent<HTMLElement>) {
    e.preventDefault();
    highlight(false);
    pick(e.dataTransfer.files);
  }
  function clear() {
    stop();
    setRows([]);
    notify(null);
    select(0);
    setOrder('added');
    requestAnimationFrame(() =>
      deck.current?.querySelector<HTMLButtonElement>('.choose')?.focus({ preventScroll: true }),
    );
  }
  function remove(id: number) {
    window.dispatchEvent(new Event('preview-demo'));
    setRows((old) => old.filter((x) => x.id !== id));
    notify(null);
  }
  function exportList() {
    const data = csv(
      done.map((r) => ({
        name: r.name,
        bpm: r.alternate ? r.result!.alternateBpm : r.result!.bpm,
        key: r.result!.key,
      })),
    );
    download(new Blob([data], { type: 'text/csv;charset=utf-8' }), 'TuneBPMKey.csv');
    trackEvent('csv_download');
  }
  // Give the next person a contrasting example, even with the default
  // invitation. A third listener gets the cover the first two didn't use.
  const replyDemo = reference?.previous
    ? demos.find((d) => d.art !== reference.art && d.art !== reference.previous?.art)?.art
    : reference?.code === '8B' || (reference?.art === 0 && reference.code !== '8A')
      ? 1
      : 0;
  const inviteKey = wheel.find((k) => k.code === reference?.code)?.key;
  const quick = currentPath === '/' && !reference;
  const first = rows[0] && printOf(rows[0]);
  const second = rows[1] && printOf(rows[1]);
  const candidate =
    reference && selected
      ? joinBeats(reference, selected)
      : first && second && (quick || rows.length === 2)
        ? joinBeats(first, second)
        : (selected ?? first ?? reference);
  const currentToken = candidate ? token(candidate) : '';
  useEffect(() => {
    setCandidate(currentToken);
  }, [setCandidate, currentToken]);
  const replaceFile = state === 'error' && !!row?.file && row.message !== 'errorMeasure';
  const failedFiles = rows.filter(
    (item) => item.message?.startsWith('error') && item.file && item.message !== 'errorMeasure',
  ).length;
  const compact = !!reference && state === 'success' && !!selected && !busy;
  const controls = (
    <div className="bar deck-controls">
      <button className="choose" disabled={rows.length >= limit || busy} onClick={() => chooseFile()}>
        <Plus />
        {t.add}
      </button>
      {rows.length > 1 && (
        <button
          className="jump-queue"
          onClick={() => {
            queue.current?.focus({ preventScroll: true });
            queue.current?.scrollIntoView({ block: 'start' });
          }}
        >
          <ListMusic />
          {t.batch} · {num(locale, rows.length)}
        </button>
      )}
      {!!done.length && (
        <button onClick={exportList}>
          <ArrowDownToLine />
          {t.exportCsv}
        </button>
      )}
      {busy ? (
        <button onClick={stop}>{t.cancel}</button>
      ) : (
        (!compact || rows.length > 1) && (
          <button className="text-btn" onClick={clear}>
            <X />
            {rows.length === 1 ? t.reset : t.clear}
          </button>
        )
      )}
    </div>
  );
  return (
    <>
      <div className={quick ? 'quick-workbench' : 'workbench'} id="tool">
        <section
          ref={deck}
          className={quick ? 'quick-zone dropzone' : 'deck dropzone'}
          id="check-track"
          data-tool="check-track"
          data-capability="check-track"
          data-operation="analyze"
          aria-label={t.toolTitle}
          data-dragging={drag}
          onDrop={onDrop}
          onDragOver={(e) => {
            e.preventDefault();
            highlight(true);
          }}
          onDragLeave={(e) => {
            if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget))
              highlight(false);
          }}
        >
          <input
            ref={input}
            type="file"
            multiple
            hidden
            accept=".mp3,.wav,.flac,.m4a,audio/mpeg,audio/wav,audio/flac,audio/mp4"
            onChange={(e) => {
              if (e.target.files) pick(e.target.files, replacing.current);
              replacing.current = null;
              e.target.multiple = true;
              e.target.value = '';
            }}
            aria-label={t.chooseFile}
            data-tool-input="track"
          />
          {quick ? (
            <>
              <QuickPair
                rows={rows}
                busy={busy}
                pick={() => chooseFile()}
                replace={chooseFile}
                sample={(pair) => {
                  if (pair) {
                    add(demos.slice(0, 2).map((d) => ({ name: d.title, art: d.art })));
                    return;
                  }
                  sample(rows[0]?.result && rows[0].art === 0 ? 1 : 0);
                }}
                remove={remove}
                cancel={stop}
                retry={(item) =>
                  void run(item.message === 'pending' ? rows.filter((r) => r.message === 'pending') : [item])
                }
                renderResult={(item, slot) => (
                  <Result
                    row={item}
                    key={item.id}
                    rows={rows.slice(0, 2)}
                    busy={busy}
                    slot={slot}
                    remove={() => remove(item.id)}
                    retry={(n) => void run([item], n)}
                    onAlt={(v) => update(item.id, { alternate: v })}
                  />
                )}
                comparison={first && second ? <Comparison base={first} pick={second} /> : null}
                first={first}
                second={second}
                openStudio={() => {
                  if (rows.length === 2) {
                    select(rows[1].id);
                    setMixFrom(rows[0].id);
                  }
                  openView('/studio/');
                  trackEvent('studio_open', { source: 'result' });
                }}
              />
              {error && <p role="alert">{t[error]}</p>}
            </>
          ) : (
            <>
              {reference && (
                <div
                  className={'bar reference' + (invited ? ' invited' : '') + (compact ? ' answered' : '')}
                  data-clarity-mask="true"
                >
                  <img
                    width="56"
                    height="56"
                    src={'/records/' + sleeves[reference.art] + '-sm.webp'}
                    alt=""
                  />
                  <div>
                    <small>{reference.previous ? t.duet : invited ? t.friend : t.target}</small>
                    {reference.previous && (
                      <span dir="ltr">
                        {num(locale, reference.previous.bpm)} BPM · {reference.previous.code} →{' '}
                      </span>
                    )}
                    <strong>
                      <bdi>
                        {num(locale, reference.bpm)} BPM · {keyName(inviteKey!, t)} · {reference.code}
                      </bdi>
                    </strong>
                  </div>
                  <Motif print={reference} entry={invited ? 'reference' : 'saved'} compact={compact} />
                  {!invited && (
                    <button
                      className="icon"
                      title={t.share}
                      aria-label={t.share}
                      onClick={() => {
                        openCard('saved', 'reference', !!reference.previous);
                        setShowReferenceCard(true);
                      }}
                    >
                      <Share2 />
                    </button>
                  )}
                  <button className="icon" aria-label={t.close} onClick={() => setReference(null)}>
                    <X />
                  </button>
                </div>
              )}
              {reference && showReferenceCard && (
                <Postcard
                  print={reference}
                  from={reference.previous ?? null}
                  source="saved"
                  entry="reference"
                  reply={false}
                  onClose={() => setShowReferenceCard(false)}
                />
              )}
              {!rows.length ? (
                <div
                  className={reference ? 'drop-pad reply-pad' : 'drop-pad'}
                  onClick={(e) => {
                    if (!(e.target as Element).closest('button,dialog,label,input')) chooseFile();
                  }}
                >
                  {!reference && <Vinyl />}
                  <FilePrompt invite={!!reference} />
                  {reference && (
                    <div className="reply-options">
                      <MelodyButton base={reference} />
                      <button data-tool-sample="check-track" onClick={() => sample(replyDemo ?? 0)}>
                        <Play size={16} />
                        {t.replySample}
                      </button>
                    </div>
                  )}
                  <div className="actions hero-actions">
                    <button
                      className="primary choose"
                      data-tool-run="check-track"
                      onClick={() => chooseFile()}
                    >
                      <FolderOpen />
                      {t.chooseFile}
                    </button>
                    {!reference && (
                      <button data-tool-sample="check-track" onClick={() => sample(0)}>
                        <Play fill="currentColor" size={16} />
                        {t.singleDemo}
                      </button>
                    )}
                  </div>
                </div>
              ) : compact ? null : (
                controls
              )}
              {error && (
                <p className="problem" role="alert">
                  {t[error]}
                </p>
              )}
              <div
                data-clarity-mask="true"
                className="tool-output"
                data-tool-output="check-track"
                data-state={state}
              >
                <div role="status" className="sr-only">
                  {row?.result
                    ? t.resultHeading +
                      ' ' +
                      (row.result.bpm ? num(locale, row.result.bpm) + ' BPM' : t.bpmUnclear) +
                      ' ' +
                      keyName(row.result.key, t)
                    : row?.message
                      ? t[row.message]
                      : ''}
                </div>
                {row && (
                  <>
                    {row.result ? (
                      <Result
                        key={row.id}
                        row={row}
                        rows={rows}
                        busy={busy}
                        retry={(n) => void run([row], n)}
                        mixFrom={mixFrom}
                        resetReply={() => (rows.length === 1 ? clear() : chooseFile(row))}
                        onAlt={(v) => update(row.id, { alternate: v })}
                      />
                    ) : (
                      <div className="progress">
                        {state === 'running' ? (
                          <LoaderCircle className="spinner" />
                        ) : state === 'error' ? (
                          <CircleAlert />
                        ) : (
                          <FileAudio2 />
                        )}
                        <strong>
                          <bdi>{row.name}</bdi>
                        </strong>
                        <p role={state === 'error' ? 'alert' : undefined}>{t[row.message!]}</p>
                        {!busy && (
                          <button
                            className="primary"
                            data-tool-run="check-track"
                            onClick={() =>
                              replaceFile
                                ? chooseFile(row)
                                : void run(
                                    state === 'ready' ? rows.filter((r) => r.message === 'pending') : [row],
                                  )
                            }
                          >
                            {replaceFile ? t.swapFile : t.reanalyze}
                          </button>
                        )}
                      </div>
                    )}
                    {next && done.length > 2 && (
                      <button
                        className="next-song"
                        onClick={() => {
                          setMixFrom(row.id);
                          select(next.id);
                          trackEvent('next_pick');
                          reveal();
                        }}
                      >
                        <Sparkles />
                        {t.nextTrack}
                        <bdi>{next.name}</bdi>
                        <ArrowUpRight />
                      </button>
                    )}
                    {compact && (
                      <details className="track-options">
                        <summary>{t.manageTracks}</summary>
                        {controls}
                      </details>
                    )}
                    {rows.length > 1 && (
                      <div className="tracklist" ref={queue} tabIndex={-1}>
                        <div className="bar queue-heading">
                          <h3>
                            {t.batch} · {num(locale, done.length)}/{num(locale, rows.length)}
                            {failedFiles > 0 && (
                              <small>
                                {' '}
                                · {t.toReplace} {num(locale, failedFiles)}
                              </small>
                            )}
                          </h3>
                          <label>
                            {t.sortBy}
                            <select
                              value={order}
                              onChange={(e) => {
                                setOrder(e.target.value as TrackOrder);
                                trackEvent('queue_sort');
                              }}
                            >
                              <option value="added">{t.addedOrder}</option>
                              <option value="tempo-up">BPM · {t.ascending}</option>
                              <option value="tempo-down">BPM · {t.descending}</option>
                              <option value="key-up">Camelot · {t.ascending}</option>
                              <option value="key-down">Camelot · {t.descending}</option>
                            </select>
                          </label>
                        </div>
                        {ordered.map((r) => (
                          <div key={r.id} className="queue-line" data-selected={r === row}>
                            <button
                              onClick={() => {
                                setMixFrom(undefined);
                                select(r.id);
                                reveal();
                              }}
                              aria-current={r === row ? 'true' : undefined}
                            >
                              <Music2 />
                              <bdi>{r.name}</bdi>
                              <span>
                                {r.result ? (
                                  <>
                                    {r.result.bpm
                                      ? num(locale, r.alternate ? r.result.alternateBpm : r.result.bpm) +
                                        ' BPM'
                                      : t.bpmUnclear}{' '}
                                    · {camelot(r.result.key) || t.keyUnclear}
                                  </>
                                ) : (
                                  t[r.message!]
                                )}
                              </span>
                            </button>
                            {!busy && (
                              <button
                                className="icon"
                                aria-label={t.remove + ' ' + r.name}
                                onClick={() => remove(r.id)}
                              >
                                <X />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
              {!row && (
                <ul className="trust" aria-label={t.benefitsLabel}>
                  <li>
                    <ShieldCheck />
                    {t.benefitLocal}
                  </li>
                  <li>
                    <Sparkles />
                    {t.benefitFree}
                  </li>
                  <li>
                    <UserRoundCheck />
                    {t.benefitNoAccount}
                  </li>
                </ul>
              )}
            </>
          )}
        </section>
        {!quick && row?.result && <p className="disclaimer">{t.estimateNote}</p>}
        {!rows.length && !reference && <ContinueMix />}
      </div>
      {!quick && <Samples pick={sample} />}
    </>
  );
}
