'use client';

import { useEffect, useState } from 'react';
import { ArrowUpRight, Bookmark, Music2 } from 'lucide-react';
import { useHomeLocale } from '../../lib/home-i18n';
import {
  dailyBeat,
  keyName,
  melodyReply,
  num,
  parsePrint,
  sleeves,
  trackEvent,
  wheel,
  type CardSource,
  type Print,
} from '../../lib/music';
import { useLibrary } from './SiteShell';
import Postcard from './Postcard';
import Motif from './Motif';

// Use the same coarse fields at every step. Neither tokens, URLs, BPM, nor
// local file names are parameters. Opening the editor is not a completed send.
export function openCard(source: CardSource, entry: string, pair: boolean, reply = false) {
  window.dispatchEvent(new Event('stop-demo'));
  window.dispatchEvent(new Event('stop-motif'));
  window.dispatchEvent(new Event('preview-demo'));
  trackEvent(reply ? 'invite_reply_open' : 'card_open', { source, entry, pair, reply });
}

export function MelodyButton({ base, daily = false }: { base: Print; daily?: boolean }) {
  const { t } = useHomeLocale();
  const { invited } = useLibrary();
  const [editing, setEditing] = useState<Print | null>(null);
  const source = daily ? 'daily' : 'melody';
  const entry = daily ? 'daily' : 'reference';
  const reply = invited && !daily;
  return (
    <>
      <button
        className="melody-reply"
        onClick={() => {
          if (reply) trackEvent('invite_match', { source, entry, pair: !!base.previous });
          openCard(source, entry, true, reply);
          setEditing(base);
        }}
      >
        <Music2 />
        {t.melodyReply}
      </button>
      {editing && (
        <Postcard
          from={editing}
          print={melodyReply(editing, (editing.art + 1) % sleeves.length)}
          paired
          compose
          source={source}
          entry={entry}
          reply={reply}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

// This row is deliberately after the upload controls. A first visit should never
// need to choose a mode, sign in, or grant access to storage to analyze audio.
export function ContinueMix() {
  const { saved } = useLibrary();
  const [today, setToday] = useState<Print | null>(null);
  const savedBeat = parsePrint(saved[0]);
  useEffect(() => {
    let timer: number;
    const refresh = () => {
      window.clearTimeout(timer);
      const now = new Date();
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      setToday(dailyBeat(now));
      timer = window.setTimeout(refresh, tomorrow.getTime() - now.getTime() + 200);
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  if (!today) return <div className="continue-mix waiting" aria-hidden="true" />;
  return (
    <div className="mix-suggestions">
      {savedBeat && <Suggestion p={savedBeat} savedBeat />}
      <Suggestion p={today} savedBeat={false} />
    </div>
  );
}

function Suggestion({ p, savedBeat }: { p: Print; savedBeat: boolean }) {
  const { t, locale } = useHomeLocale();
  const { resume } = useLibrary();
  const key = wheel.find((k) => k.code === p.code)!.key;
  return (
    <section className="continue-mix" aria-label={savedBeat ? t.saved : t.today} data-clarity-mask="true">
      <div className="sound-sleeve">
        <img src={'/records/' + sleeves[p.art] + '-sm.webp'} width="60" height="60" alt="" />
        <Motif print={p} entry={savedBeat ? 'saved' : 'daily'} compact />
      </div>
      <div className="continue-info">
        <h2>{savedBeat ? (p.previous ? t.duet : t.saved) : t.today}</h2>
        <bdi dir="ltr">
          {p.previous && (
            <>
              {num(locale, p.previous.bpm)} · {p.previous.code} →{' '}
            </>
          )}
          {num(locale, p.bpm)} BPM · {!p.previous && <>{keyName(key, t)} · </>}
          {p.code}
        </bdi>
      </div>
      {savedBeat ? (
        <button className="resume-beat" onClick={() => resume(p, 'continue')}>
          <Bookmark fill="currentColor" />
          {t.keepPlaying}
          <ArrowUpRight />
        </button>
      ) : (
        <MelodyButton base={p} daily />
      )}
    </section>
  );
}
