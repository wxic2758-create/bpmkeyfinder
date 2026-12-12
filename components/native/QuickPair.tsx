'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowUpRight, AudioLines, Disc3, LoaderCircle, Pause, Plus, Share2, Upload, X } from 'lucide-react';
import { useHomeLocale } from '../../lib/home-i18n';
import { audioContextCtor } from '../../lib/read-audio';
import { num, trackEvent, keyName, type Print } from '../../lib/music';
import { BlendProgress, playBlend, type Blend } from './Player';
import { openCard } from './Relay';
import FilePrompt from './FilePrompt';
import Postcard from './Postcard';
import type { Row } from './Analyzer';

function Pressings() {
  return (
    <div className="sleeve" aria-hidden="true" dir="ltr">
      <div className="pressing">
        <i>A</i>
      </div>
      <div className="pressing">
        <i>B</i>
      </div>
    </div>
  );
}

type QuickProps = {
  rows: Row[];
  busy: boolean;
  pick: () => void;
  sample: (pair: boolean) => void;
  remove: (id: number) => void;
  cancel: () => void;
  retry: (item: Row) => void;
  replace: (item: Row) => void;
  renderResult: (row: Row, slot: 'A' | 'B') => ReactNode;
  first: Print | null;
  second: Print | null;
  comparison: ReactNode;
  openStudio: () => void;
};

export default function QuickPair({
  rows,
  busy,
  pick,
  sample,
  remove,
  cancel,
  retry,
  replace,
  renderResult,
  comparison,
  first,
  second,
  openStudio,
}: QuickProps) {
  const { t, locale, href } = useHomeLocale();
  const a = rows[0]?.result,
    b = rows[1]?.result;
  const [playing, setPlaying] = useState(false);
  const [blend, setBlend] = useState<Blend | null>(null);
  const source =
    rows[0]?.file && rows[1]?.file ? 'upload' : rows[0]?.file || rows[1]?.file ? 'mixed' : 'sample';
  const [sharing, setSharing] = useState(false);
  const [soundError, setSoundError] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const scheduled = useRef(false);
  function stop() {
    const ac = audio.current;
    audio.current = null;
    scheduled.current = false;
    setBlend(null);
    if (ac) void ac.close().catch(() => {});
    setPlaying(false);
  }
  useEffect(() => {
    window.addEventListener('preview-demo', stop);
    return () => {
      window.removeEventListener('preview-demo', stop);
      stop();
    };
  }, []);
  // Unlock audio directly from the initiating gesture, including on mobile.
  // Wait for the two measurements before scheduling the crossover.
  function preview() {
    if (playing) {
      stop();
      return;
    }
    window.dispatchEvent(new Event('preview-demo'));
    window.dispatchEvent(new Event('stop-motif'));
    window.dispatchEvent(new Event('stop-demo'));
    setSoundError(false);
    if (!rows.length) sample(true);
    try {
      const Ctor = audioContextCtor();
      if (!Ctor) throw Error();
      const ac = new Ctor();
      audio.current = ac;
      setPlaying(true);
      void ac.resume().catch(() => {
        if (audio.current === ac) {
          stop();
          setSoundError(true);
        }
      });
    } catch {
      stop();
      setSoundError(true);
    }
  }
  useEffect(() => {
    const ac = audio.current;
    if (!playing || !ac) return;
    if (busy) {
      if (scheduled.current) stop();
      return;
    }
    if (!a?.bpm || !b?.bpm) {
      stop();
      return;
    }
    if (scheduled.current) return;
    scheduled.current = true;
    try {
      const last = playBlend(ac, a, b, ac.currentTime + 0.05);
      setBlend(last);
      last.node.onended = () => {
        if (audio.current === ac) stop();
      };
      trackEvent('transition_play', { source: 'pair' });
    } catch {
      stop();
      setSoundError(true);
    }
  }, [playing, a, b, busy]);
  function deck(item: Row, slot: 'A' | 'B') {
    const waiting = item.message === 'pending' && !busy;
    const measuring = busy && ['decoding', 'measuring', 'pending'].includes(item.message || '');
    const state = item.result ? 'success' : measuring ? 'running' : waiting ? 'ready' : 'error';
    const changeFile = state === 'error' && !!item.file && item.message !== 'errorMeasure';
    return (
      <section
        key={item.id}
        className="quick-deck"
        data-deck={slot}
        data-state={state}
        data-tool-output="check-track"
        aria-label={t.toolTitle + ' ' + slot}
      >
        {item.result ? (
          renderResult(item, slot)
        ) : (
          <div className="progress">
            {measuring && <LoaderCircle className="spinner" />}
            <strong>
              <bdi>{item.name}</bdi>
            </strong>
            <p role={state === 'error' ? 'alert' : 'status'}>{t[item.message!]}</p>
            <div className="actions">
              {busy ? (
                <button onClick={cancel}>{t.cancel}</button>
              ) : (
                <>
                  <button className="primary" onClick={() => (changeFile ? replace(item) : retry(item))}>
                    {changeFile ? t.swapFile : t.reanalyze}
                  </button>
                  <button
                    onClick={() => {
                      stop();
                      remove(item.id);
                    }}
                  >
                    <X />
                    {t.remove}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </section>
    );
  }
  return (
    <>
      {a && b && (
        <div className="pair-listen" data-clarity-mask="true">
          {comparison}
          <div className="bar">
            {!!a.bpm && !!b.bpm && (
              <button className="blend-toggle" onClick={preview}>
                {playing ? <Pause /> : <AudioLines />}
                {playing ? t.pause : t.originalPreview}
              </button>
            )}
            {first && second && (
              <button
                className="share-pair"
                onClick={() => {
                  stop();
                  setSharing(true);
                  openCard(source, 'pair', true);
                }}
              >
                <Share2 />
                {t.sharePair}
              </button>
            )}
          </div>
          {!!a.bpm && !!b.bpm && (
            <div className="blend-note">
              <small>{t.fade}</small>
              {blend && <BlendProgress blend={blend} />}
            </div>
          )}
        </div>
      )}
      {first && second && sharing && (
        <Postcard
          print={second}
          from={first}
          paired
          source={source}
          entry="pair"
          reply={false}
          onClose={() => setSharing(false)}
        />
      )}
      <div className="sr-only" role="status">
        {rows.slice(0, 2).map((r, i) => (
          <span key={r.id}>
            {r.result
              ? (i ? 'B ' : 'A ') +
                (r.result.bpm
                  ? num(locale, r.alternate ? r.result.alternateBpm : r.result.bpm) + ' BPM'
                  : t.bpmUnclear) +
                ' · ' +
                (r.result.key ? keyName(r.result.key, t) : t.keyUnclear) +
                ' '
              : ''}
          </span>
        ))}
      </div>
      <div className="quick-rack" data-clarity-mask="true">
        {rows.length ? (
          deck(rows[0], 'A')
        ) : (
          <section
            className="quick-load"
            data-tool-output="check-track"
            data-state="idle"
            onClick={(e) => {
              if (!(e.target as Element).closest('button')) pick();
            }}
          >
            <FilePrompt />
            <div className="load-actions">
              <button className="primary choose" data-tool-run="check-track" onClick={pick}>
                <Upload />
                {t.chooseFile}
              </button>
              <button data-tool-sample="check-track" onClick={() => sample(false)}>
                <span className="disc-icon" aria-hidden="true" />
                {t.singleDemo}
              </button>
            </div>
          </section>
        )}
        {rows[1] ? (
          deck(rows[1], 'B')
        ) : (
          <div className="pair-cover">
            <Pressings />
            {!rows.length ? (
              <button className="preview-pair" onClick={preview}>
                {t.demoPair}
                <ArrowUpRight />
              </button>
            ) : (
              <div className="pair-choices">
                <button className="add-pair" onClick={pick} disabled={busy}>
                  <Plus />
                  {t.compareTrack}
                </button>
                <button className="preview-pair" disabled={busy} onClick={() => sample(false)}>
                  {t.sample} B<ArrowUpRight />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      {soundError && <p role="alert">{t.errorPlayback}</p>}
      {rows.length > 0 && (
        <div className="quick-to-studio">
          <a
            className="cta-link"
            href={href('/studio/')}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) {
                e.preventDefault();
                stop();
                openStudio();
              }
            }}
          >
            <Disc3 />
            {t.studioTitle}
            {rows.length > 2 ? ' · ' + num(locale, rows.length) : ''}
            <ArrowUpRight />
          </a>
          <p>{t.studioLead}</p>
        </div>
      )}
      {(a || b) && <p className="disclaimer">{t.estimateNote}</p>}
    </>
  );
}
