'use client';
import { useState, useEffect, useCallback } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { useHomeLocale } from '../../lib/home-i18n';
import { wheel, compatible, num, keyName, trackEvent, referenceTempos } from '../../lib/music';

function Tap() {
  const { t, locale } = useHomeLocale();
  const [times, setTimes] = useState<number[]>([]);
  const tap = useCallback(() => {
    const now = performance.now();
    setTimes((prev) => {
      const last = prev[prev.length - 1];
      if (now - last < 120) return prev;
      return now - last >= 3000 ? [now] : [...prev, now].slice(-12);
    });
  }, []);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.code !== 'Space' ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        (e.target as HTMLElement)?.closest('input,select,textarea,button:not(.tap),a')
      )
        return;
      e.preventDefault();
      if (!e.repeat) tap();
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [tap]);
  const deltas = times
    .slice(1)
    .map((v, i) => v - times[i])
    .sort((a, b) => a - b);
  const mid = (deltas.length - 1) / 2,
    ms = (deltas[Math.floor(mid)] + deltas[Math.ceil(mid)]) / 2;
  useEffect(() => {
    if (times.length === 4) trackEvent('tempo_tapped');
  }, [times.length]);
  return (
    <div className="tapper">
      <output>
        {ms ? num(locale, Math.round(60000 / ms)) : '—'} <small>BPM</small>
      </output>
      <button className="tap primary" onClick={tap}>
        {t.tap}
      </button>
      <div>
        <span>
          {t.taps} · {num(locale, times.length)}
        </span>
        <button className="icon" onClick={() => setTimes([])} aria-label={t.restart}>
          <RotateCcw />
        </button>
      </div>
      {ms > 0 && (
        <p className="muted">
          ½ × {num(locale, 30000 / ms)} BPM · 2 × {num(locale, 120000 / ms)} BPM
        </p>
      )}
    </div>
  );
}

function Wheel({ embedded, initialCode }: { embedded: boolean; initialCode: string }) {
  const { t } = useHomeLocale();
  const [selected, select] = useState(initialCode);
  function choose(code: string) {
    select(code);
    if (!embedded) history.replaceState(history.state, '', '#' + code);
    trackEvent('wheel_select');
  }
  useEffect(() => {
    if (embedded) return;
    function read() {
      const code = location.hash.slice(1);
      select(wheel.some((item) => item.code === code) ? code : initialCode);
    }
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [embedded, initialCode]);
  const neighbors = compatible(selected);
  return (
    <div className="wheel-tool" id="wheel">
      <div className="wheel" dir="ltr" role="group" aria-label={t.wheelTitle}>
        {wheel.map(({ code, key }, i) => {
          const angle = (((i % 12) + 1) * Math.PI) / 6,
            radius = i < 12 ? 29 : 43;
          return (
            <button
              key={code}
              title={keyName(key, t)}
              aria-label={code + ' · ' + keyName(key, t)}
              aria-pressed={selected === code}
              data-near={neighbors.some((n) => n.code === code)}
              style={{
                left: (50 + Math.sin(angle) * radius).toFixed(3) + '%',
                top: (50 - Math.cos(angle) * radius).toFixed(3) + '%',
              }}
              onClick={() => choose(code)}
            >
              {code}
            </button>
          );
        })}
        <strong>
          {selected}
          <small dir="auto">{keyName(wheel.find((k) => k.code === selected)!.key, t)}</small>
        </strong>
      </div>
      <strong>{t.matches}</strong>
      <div className="actions">
        {neighbors.map((n) => (
          <button key={n.code} onClick={() => choose(n.code)}>
            {n.code} · {keyName(n.key, t)}
          </button>
        ))}
      </div>
    </div>
  );
}
export default function Tools({
  mode,
  embedded = false,
  initialCode = '8A',
}: {
  mode: 'tap' | 'wheel';
  embedded?: boolean;
  initialCode?: string;
}) {
  const { t, href } = useHomeLocale();
  const isTap = mode === 'tap';
  const interior = (
    <div className="tool-widget">
      <p>{isTap ? t.tapLead : t.wheelLead}</p>
      {isTap ? <Tap /> : <Wheel embedded={embedded} initialCode={initialCode} />}
      <p className="muted">{isTap ? t.tapBody : t.wheelBody}</p>
    </div>
  );
  if (embedded) return interior;
  return (
    <main id="main" className="studio standalone">
      <div className="scenery" aria-hidden="true" />
      <h1>{isTap ? t.tapTitle : t.wheelTitle}</h1>
      <section className="deck">{interior}</section>
      <div className="actions">
        <a className="cta-link" href={href('/')}>
          {t.navTool}
          <ArrowRight />
        </a>
      </div>
      <Lookup mode={mode} />
    </main>
  );
}

function Lookup({ mode }: { mode: 'tap' | 'wheel' }) {
  const { locale, t } = useHomeLocale();
  const interval = (bpm: number) =>
    new Intl.NumberFormat(locale, { style: 'unit', unit: 'millisecond', maximumFractionDigits: 1 }).format(
      60000 / bpm,
    );
  if (mode === 'tap')
    return (
      <section className="lookup">
        <h2>BPM ↔ ms</h2>
        <table>
          <thead>
            <tr>
              <th scope="col">{t.bpmLabel}</th>
              <th scope="col" dir="ltr">
                {num(locale, 60000)} ms ÷ BPM
              </th>
            </tr>
          </thead>
          <tbody>
            {referenceTempos.map((bpm) => (
              <tr key={bpm}>
                <th scope="row">{num(locale, bpm)} BPM</th>
                <td>{interval(bpm)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    );
  return (
    <section className="lookup">
      <h2>{t.wheelTitle}</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Camelot</th>
            <th scope="col">{t.keyLabel}</th>
            <th scope="col">{t.matches}</th>
          </tr>
        </thead>
        <tbody>
          {wheel.map(({ code, key }) => (
            <tr key={code}>
              <th scope="row">
                <a
                  href={'#' + code}
                  onClick={() => {
                    document.getElementById('wheel')?.scrollIntoView({ block: 'center' });
                    document
                      .querySelector<HTMLButtonElement>('.wheel button[aria-label^="' + code + ' "]')
                      ?.focus({ preventScroll: true });
                  }}
                >
                  {code}
                </a>
              </th>
              <td>
                <bdi>{keyName(key, t)}</bdi>
              </td>
              <td dir="ltr">
                {compatible(code)
                  .map((c) => c.code)
                  .join(' · ')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
