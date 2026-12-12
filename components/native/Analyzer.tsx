'use client';

import { compare, formatKey, notation, observe } from '../../lib/studio';
import { exercise } from '../../lib/practice';
import { studio } from '../../locales/studio';
import { Passage, type Clock } from './Passage';
import MixCard from './MixCard';
import CheckKey from './CheckKey';
import { useEffect, useRef, useState, type RefObject, type ChangeEvent, type DragEvent } from 'react';
import { parsePcmWav, synthesizeSampleWav, type DecodedAudio, type MeasurementResult } from '../../lib/audio-analyzer';
import { interpolate, useHomeLocale, type HomeStringKey } from '../../lib/home-i18n';

type OutputState = 'idle' | 'ready' | 'running' | 'success' | 'error';
type AudioSourceKind = 'sample' | 'upload';
type PlaybackState = 'stopped' | 'playing' | 'paused';
type WebkitAudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
  webkitOfflineAudioContext?: typeof OfflineAudioContext;
  gtag?: (command: 'event', eventName: string, params?: Record<string, string | number | boolean>) => void;
};

const MAX_BYTES = 25_000_000;
const MIN_SECONDS = 4;
const MAX_SECONDS = 10 * 60;

function trackEvent(eventName: string, params?: Record<string, string | number | boolean>) {
  try { (window as WebkitAudioWindow).gtag?.('event', eventName, params); } catch { /* analysis never depends on analytics */ }
}

function audioContextCtor(): typeof AudioContext | null {
  const w = window as WebkitAudioWindow;
  return window.AudioContext ?? w.webkitAudioContext ?? null;
}

function bufferToDecoded(buffer: AudioBuffer): DecodedAudio {
  return {
    sampleRate: buffer.sampleRate,
    length: buffer.length,
    duration: buffer.duration,
    channels: Array.from({ length: buffer.numberOfChannels }, (_, ch) => buffer.getChannelData(ch)),
  };
}

async function decodeAudioBytes(bytes: ArrayBuffer): Promise<DecodedAudio> {
  const wav = parsePcmWav(bytes);
  if (wav) return wav;
  const w = window as WebkitAudioWindow;
  const OfflineCtor = window.OfflineAudioContext ?? w.webkitOfflineAudioContext;
  if (OfflineCtor) {
    try {
      const offline = new OfflineCtor(1, 1, 44100);
      return bufferToDecoded(await offline.decodeAudioData(bytes.slice(0)));
    } catch { /* try a real audio context next */ }
  }
  const Ctor = audioContextCtor();
  if (!Ctor) throw new Error('decode');
  const ctx = new Ctor();
  try { return bufferToDecoded(await ctx.decodeAudioData(bytes.slice(0))); }
  finally { void ctx.close().catch(() => {}); }
}

function validateFile(file: File): HomeStringKey | null {
  if (!/\.(mp3|wav)$/i.test(file.name)) return 'errorType';
  if (file.size > MAX_BYTES) return 'errorSize';
  return null;
}

// Check metadata before allocating a full decoded PCM buffer. Some compressed
// files are small on disk but expand to a very long recording in memory.
function probeDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const audio = document.createElement('audio');
    const url = URL.createObjectURL(file);
    let settled = false;
    const finish = (duration: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      audio.onloadedmetadata = null;
      audio.onerror = null;
      audio.removeAttribute('src');
      URL.revokeObjectURL(url);
      resolve(duration);
    };
    const timer = setTimeout(() => finish(null), 6000);
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => finish(Number.isFinite(audio.duration) ? audio.duration : null);
    audio.onerror = () => finish(null);
    audio.src = url;
    audio.load();
  });
}

type DeckProps = {
  id: 'A' | 'B';
  publish: (m: MeasurementResult | null) => void;
  listen: (id: 'A' | 'B', stop: () => void) => void;
  controls: RefObject<HTMLButtonElement | null>;
  playback: PlaybackState;
  setPlayback: (state: PlaybackState) => void;
  remove?: () => void;
};

function Deck({ id, publish, listen, controls, playback, setPlayback, remove }: DeckProps) {
  const { locale, t } = useHomeLocale();
  const [clock, setClock] = useState<Clock | null>(null);
  const [dry, setDry] = useState(false);
  // Server HTML is readable immediately. Enable file and sample actions
  // only after React has attached the handlers, including on a slow connection.
  const [interactive, setInteractive] = useState(false);
  useEffect(() => setInteractive(true), []);
  const deckRef = useRef<HTMLElement>(null);
  const outputRef = useRef<HTMLDivElement>(null);
  const activity = useRef(0);
  const follow = useRef(-1);
  const playbackId = useRef(0);
  const [file, setFile] = useState<File | null>(null);
  const [fileSource, setFileSource] = useState<AudioSourceKind>('upload');
  const [outputState, setOutputState] = useState<OutputState>('idle');
  const [statusKey, setStatusKey] = useState<HomeStringKey | null>(null);
  const [result, setResult] = useState<MeasurementResult | null>(null);
  const [alternate, setAlternate] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState(false);
  const [noticeKey, setNoticeKey] = useState<HomeStringKey | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const decodedRef = useRef<DecodedAudio | null>(null);
  const srcRef = useRef<AudioBufferSourceNode | null>(null);
  const clickNodesRef = useRef<OscillatorNode[]>([]);
  const workerRef = useRef<Worker | null>(null);
  const workerRejectRef = useRef<((error: Error) => void) | null>(null);
  const seqRef = useRef(0);

  useEffect(() => {
    function mark() { activity.current++; }
    const events = ['pointerdown', 'keydown', 'touchmove', 'wheel', 'focusin'];
    events.forEach(type => window.addEventListener(type, mark, { passive: true }));
    return () => events.forEach(type => window.removeEventListener(type, mark));
  }, []);
  useEffect(() => {
    if (outputState !== 'success' && outputState !== 'error') return;
    const panel = outputRef.current;
    if (!panel || activity.current !== follow.current || !document.hasFocus()) return;
    panel.focus({ preventScroll: true });
    const bounds = panel.getBoundingClientRect();
    const pair = id === 'B' && panel.closest('.studio')?.querySelector('.comparison');
    const pairControls = pair && pair.querySelector('.pair-summary');
    const showPair = pairControls && pairControls.getBoundingClientRect().height > 0;
    if (bounds.top < 0 || bounds.top + Math.min(470, bounds.height) > innerHeight ||
        (showPair && pair.getBoundingClientRect().bottom > innerHeight))
      panel.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [outputState, id]);

  function stopPlayback() {
    playbackId.current++;
    setClock(null);
    if (srcRef.current) {
      srcRef.current.onended = null;
      try { srcRef.current.stop(); } catch { /* source may have ended */ }
      srcRef.current.disconnect();
      srcRef.current = null;
    }
    for (const osc of clickNodesRef.current) {
      try { osc.stop(); } catch { /* oscillator may have ended */ }
      osc.disconnect();
    }
    clickNodesRef.current = [];
    setPlayback('stopped');
  }

  function clearAnalysis() {
    seqRef.current += 1;
    workerRejectRef.current?.(new Error('cancelled'));
    workerRejectRef.current = null;
    workerRef.current?.terminate();
    workerRef.current = null;
    stopPlayback();
    decodedRef.current = null;
    if (ctxRef.current) { void ctxRef.current.close().catch(() => {}); ctxRef.current = null; }
    setResult(null);
    publish(null);
    setDry(false);
    setAlternate(false);
    setCopied(false);
    setNoticeKey(null);
    setStatusKey(null);
  }

  useEffect(() => () => {
    seqRef.current += 1;
    playbackId.current++;
    decodedRef.current = null;
    workerRejectRef.current?.(new Error('cancelled'));
    workerRef.current?.terminate();
    if (srcRef.current) { try { srcRef.current.stop(); } catch { /* ended */ } }
    for (const osc of clickNodesRef.current) { try { osc.stop(); } catch { /* ended */ } }
    if (ctxRef.current) void ctxRef.current.close().catch(() => {});
  }, []);

  function selectFile(next: File | null, source: AudioSourceKind = 'upload') {
    clearAnalysis();
    setFile(next);
    setFileSource(source);
    if (!next) { setOutputState('idle'); return; }
    const issue = validateFile(next);
    setOutputState(issue ? 'error' : 'ready');
    setStatusKey(issue);
    if (!issue) focusAfterUpdate('[data-tool-run]');
    else focusAfterUpdate('.readout');
  }

  async function runAnalysis(selected: File | null = file, source: AudioSourceKind = fileSource) {
    if (!selected) { setOutputState('error'); setStatusKey('errorNoFile'); return; }
    const issue = validateFile(selected);
    if (issue) { setOutputState('error'); setStatusKey(issue); return; }
    clearAnalysis();
    const runId = seqRef.current;
    follow.current = activity.current;
    observe('start');
    setOutputState('running');
    setStatusKey('decoding');
    trackEvent('task_start', { source });
    try {
      const duration = await probeDuration(selected);
      if (seqRef.current !== runId) return;
      if (duration !== null && duration < MIN_SECONDS) throw new Error('short');
      if (duration !== null && duration > MAX_SECONDS) throw new Error('long');
      const bytes = await selected.arrayBuffer();
      if (seqRef.current !== runId) return;
      const decoded = await Promise.race([
        decodeAudioBytes(bytes),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('decode timeout')), 45000)),
      ]);
      if (seqRef.current !== runId) return;
      if (!decoded.length || decoded.duration < MIN_SECONDS) throw new Error('short');
      if (decoded.duration > MAX_SECONDS) throw new Error('long');
      trackEvent('readable_file', { source });
      setStatusKey('measuring');
      // The estimator uses one representative 16-second passage. Send only
      // that passage to the worker, keeping long recordings out of the clone.
      const passageStart = Math.floor(Math.max(0, decoded.duration - 16) * 0.4 * decoded.sampleRate);
      const passageLength = Math.min(decoded.length - passageStart, Math.round(16 * decoded.sampleRate));
      const passage: DecodedAudio = {
        sampleRate: decoded.sampleRate,
        length: passageLength,
        duration: passageLength / decoded.sampleRate,
        channels: decoded.channels.map((channel) => channel.slice(passageStart, passageStart + passageLength)),
      };
      const measured = await new Promise<MeasurementResult>((resolve, reject) => {
        const watchdog = setTimeout(() => reject(new Error('measure timeout')), 30000);
        workerRejectRef.current = (error) => { clearTimeout(watchdog); reject(error); };
        const worker = new Worker(new URL('../../lib/audio-worker.ts', import.meta.url), { type: 'module' });
        workerRef.current = worker;
        worker.onmessage = (event: MessageEvent<{ result?: MeasurementResult; error?: string }>) => {
          clearTimeout(watchdog);
          if (event.data.result) resolve(event.data.result);
          else reject(new Error(event.data.error ?? 'measure'));
        };
        worker.onerror = () => { clearTimeout(watchdog); reject(new Error('measure')); };
        worker.postMessage(passage);
      });
      if (seqRef.current !== runId) return;
      workerRejectRef.current = null;
      decodedRef.current = passage;
      measured.start += passageStart / decoded.sampleRate;
      setResult(measured);
      publish(measured);
      if (measured.bpm || notation(measured.key)) {
        observe('result');
        if (location.hash === '#mix-note') observe('link_result');
      }
      setOutputState('success');
      setStatusKey(null);
      trackEvent('task_complete', { source, has_bpm: measured.bpm > 0 });
    } catch (error) {
      if (seqRef.current !== runId) return;
      const reason = error instanceof Error ? error.message : '';
      setResult(null);
      decodedRef.current = null;
      setOutputState('error');
      setStatusKey(reason === 'short' ? 'errorShort' : reason === 'long' ? 'errorLong' : /silent/.test(reason) ? 'errorSilent' : /decode/.test(reason) ? 'errorDecode' : 'errorMeasure');
    } finally {
      if (seqRef.current === runId) { workerRejectRef.current = null; workerRef.current?.terminate(); workerRef.current = null; }
    }
  }

  function trySample() {
    observe('sample');
    const bytes = id === 'B' ? exercise() : synthesizeSampleWav({ durationSec: 16, sampleRate: 22050 });
    const sample = new File([bytes], 'sample.wav', { type: 'audio/wav' });
    if (inputRef.current) inputRef.current.value = '';
    selectFile(sample, 'sample');
    void runAnalysis(sample, 'sample');
  }

  function focusAfterUpdate(selector: string) {
    const atAction = activity.current;
    const sequence = seqRef.current;
    requestAnimationFrame(() => {
      if (sequence === seqRef.current && atAction === activity.current)
        deckRef.current?.querySelector<HTMLElement>(selector)?.focus();
    });
  }

  function reset() {
    if (inputRef.current) inputRef.current.value = '';
    selectFile(null);
    focusAfterUpdate('.choose-button');
  }

  function cancel() {
    if (outputState !== 'running') return;
    clearAnalysis();
    setOutputState(file ? 'ready' : 'idle');
    focusAfterUpdate('[data-tool-run]');
  }

  function onPicked(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0];
    if (chosen) selectFile(chosen);
    event.target.value = '';
  }

  function onDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDragging(false);
    const files = Array.from(event.dataTransfer.files);
    if (!files.length) return;
    if (files.length > 1) { clearAnalysis(); setFile(null); setOutputState('error'); setStatusKey('errorMultiple'); return; }
    if (inputRef.current) inputRef.current.value = '';
    selectFile(files[0] ?? null);
  }

  async function startPlayback(useAlternate: boolean, original = dry) {
    listen(id, stopPlayback);
    stopPlayback();
    if (!result || !decodedRef.current) return;
    const playbackRunId = playbackId.current;
    const Ctor = audioContextCtor();
    if (!Ctor) { setNoticeKey('errorPlayback'); return; }
    try {
      let ctx = ctxRef.current;
      if (!ctx || ctx.state === 'closed') { ctx = new Ctor(); ctxRef.current = ctx; }
      await ctx.resume();
      if (playbackRunId !== playbackId.current || !decodedRef.current) return;
      const decoded = decodedRef.current;
      const count = Math.min(decoded.length, Math.round(result.length * decoded.sampleRate));
      const passage = ctx.createBuffer(decoded.channels.length, count, decoded.sampleRate);
      for (let ch = 0; ch < decoded.channels.length; ch++) passage.copyToChannel(new Float32Array(decoded.channels[ch].subarray(0, count)), ch);
      const bus = ctx.createGain();
      bus.gain.value = 0.86;
      bus.connect(ctx.destination);
      const source = ctx.createBufferSource();
      source.buffer = passage;
      source.connect(bus);
      srcRef.current = source;
      const startAt = ctx.currentTime + 0.05;
      const clickBpm = useAlternate ? result.alternateBpm : result.bpm;
      const clicks: OscillatorNode[] = [];
      if (!original && clickBpm > 0) {
        for (let offset = result.phase % (60 / clickBpm); offset < result.length; offset += 60 / clickBpm) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.frequency.value = useAlternate ? 1040 : 1320;
          gain.gain.setValueAtTime(0.15, startAt + offset);
          gain.gain.exponentialRampToValueAtTime(0.001, startAt + offset + 0.028);
          osc.connect(gain); gain.connect(bus);
          osc.start(startAt + offset); osc.stop(startAt + offset + 0.03);
          clicks.push(osc);
        }
      }
      clickNodesRef.current = clicks;
      source.onended = () => { if (srcRef.current === source) { srcRef.current = null; setClock(null); setPlayback('stopped'); bus.disconnect(); } };
      source.start(startAt);
      setClock({ctx, start: startAt});
      observe('listen');
      setNoticeKey(null);
      setPlayback('playing');
      trackEvent('check_play', { clicks: original ? 'off' : useAlternate ? 'alternate' : 'primary' });
    } catch { if (playbackRunId !== playbackId.current) return; stopPlayback(); setNoticeKey('errorPlayback'); }
  }

  async function togglePlayback() {
    const token = playbackId.current;
    const ctx = ctxRef.current;
    if (playback === 'playing' && ctx) {
      try { await ctx.suspend(); if (token === playbackId.current) setPlayback('paused'); }
      catch { setNoticeKey('errorPlayback'); }
    } else if (playback === 'paused' && ctx) {
      try { await ctx.resume(); if (token === playbackId.current) setPlayback('playing'); }
      catch { setNoticeKey('errorPlayback'); }
    } else void startPlayback(alternate);
  }

  function chooseClicks(value: boolean, original = false) {
    setDry(original);
    setAlternate(value);
    if (playback === 'playing') void startPlayback(value, original);
    else if (playback === 'paused') stopPlayback();
  }

  async function copyResult() {
    if (!result) return;
    const token = seqRef.current;
    const key = formatKey(result.key, t.major, t.minor, t.keyUnclear);
    const text = `${result.bpm ? `${result.bpm} BPM` : t.bpmUnclear} · ${key}`;
    try { await navigator.clipboard.writeText(text); if (token !== seqRef.current) return; setCopied(true); setNoticeKey(null); }
    catch { if (token === seqRef.current) { setCopied(false); setNoticeKey('errorCopy'); } }
  }

  const localizedKey = result ? formatKey(result.key, t.major, t.minor, t.keyUnclear) : '';
  const number = (value: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value);
  const isRunning = outputState === 'running';
  const status = statusKey ? t[statusKey] : '';
  const success = outputState === 'success' && result && decodedRef.current;
  const chosen = fileSource === 'sample' ? t.sampleName : file?.name;
  const picker = <button className="choose-button" type="button" disabled={!interactive} onClick={() => inputRef.current?.click()}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5"/></svg>
    {t.chooseFile}
  </button>;
  return <section ref={deckRef} className="deck dropzone" data-clarity-mask="true" data-deck={id} data-dragging={dragging} aria-label={t.toolTitle + ' ' + id}
    onDragEnter={e => { e.preventDefault(); setDragging(true); }}
    onDragOver={e => e.preventDefault()} onDragLeave={e => { if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget)) setDragging(false); }}
    onDrop={onDrop}>
    <input ref={inputRef} hidden type="file" accept=".mp3,.wav,audio/mpeg,audio/wav" onChange={onPicked} aria-label={t.chooseFile} data-tool-input="track"/>
    {!success && <div className="load-track">
      <h2>{id === 'B' && <span className="deck-id">B</span>}{file ? t.toolTitle : t.dropTitle}</h2>
      <p className="limits">{t.fileRules}</p>
      {file && <bdi className="filename" data-clarity-mask="true">{chosen}</bdi>}
      <div className="load-actions" aria-busy={!interactive}>
        {file && !validateFile(file) && !isRunning &&
          <button type="button" className="primary" data-tool-run="check-track" onClick={() => void runAnalysis()}>{t.analyze}</button>}
        {isRunning && <button type="button" onClick={cancel}>{t.cancel}</button>}
        {picker}
        {!isRunning && <button type="button" disabled={!interactive} data-tool-sample="check-track" onClick={trySample}>
          <span className="disc-icon" aria-hidden="true"/>{t.sample}{id === 'B' ? ' B' : ''}
        </button>}
        {file && !isRunning && <button type="button" className="plain" onClick={reset}>{t.reset}</button>}
      </div>
    </div>}
    <div className="readout" data-tool-output="check-track" data-state={outputState} ref={outputRef} tabIndex={-1}
      role="region" aria-label={t.resultHeading + ' ' + id}>
      <div role="status" className={success ? 'sr-only' : 'state-note'}>
        {success && result ? [id, t.estimate, result.bpm ? number(result.bpm)+' BPM' : t.bpmUnclear, localizedKey].join(' · ')
          : outputState === 'ready' ? interpolate(t.readyStatus, { name: chosen || '' }) : status}
      </div>
      {success && result && <>
        <div className="deck-title"><span className="deck-id">{id}</span><bdi className="filename" data-clarity-mask="true">{chosen}</bdi>
          <span>{t.estimate}</span>
          <CheckKey value={result.key} silence={() => { listen(id, stopPlayback); stopPlayback(); }}/>
          {id === 'A' && <button type="button" className="plain clear" aria-label={t.reset} onClick={reset}>×</button>}</div>
        <div className="metrics">
          <div className="metric"><span>{t.bpmLabel}</span><strong>{result.bpm ? number(result.bpm) : t.bpmUnclear}</strong>{!!result.bpm && <small> BPM</small>}</div>
          <div className="metric"><span>{t.keyLabel} <bdi dir="ltr">{notation(result.key)}</bdi></span><strong><bdi>{localizedKey}</bdi></strong></div>
        </div>
        <Passage audio={success} clock={clock} moving={playback === 'playing'}/>
        <p className="passage">{interpolate(t.passageLabel, { start:number(result.start), end:number(result.start+result.length) })}</p>
        <button type="button" className="primary listen" ref={controls} onClick={() => void togglePlayback()}>
          <span aria-hidden="true">{playback === 'playing' ? 'Ⅱ' : '▶'}</span>
          {playback === 'playing' ? t.pause : playback === 'paused' ? t.resume : t.play}
        </button>
        {!!result.bpm && <div className="counts" role="group" aria-label={t.playHint}>
          <button type="button" aria-pressed={dry} onClick={() => chooseClicks(false,true)}>{t.original}</button>
          <button type="button" data-clicks="primary" aria-pressed={!dry && !alternate} onClick={() => chooseClicks(false)}>{interpolate(t.primaryClicks,{bpm:number(result.bpm)})}</button>
          <button type="button" data-clicks="alternate" aria-pressed={!dry && alternate} onClick={() => chooseClicks(true)}>{interpolate(t.alternateClicks,{bpm:number(result.alternateBpm)})}</button>
        </div>}
        <div className="result-actions">
          <button type="button" onClick={() => void copyResult()}>{copied ? t.copied : t.copy}</button>
          <button type="button" className="plain" onClick={() => void runAnalysis()}>{t.reanalyze}</button>
          {picker}
        </div>
        {noticeKey && <p role="alert">{t[noticeKey]}</p>}
      </>}
    </div>
    {remove && <button type="button" className="plain remove" onClick={remove}>× {t.remove}</button>}
  </section>;
}

function Sleeve() {
  return <div className="sleeve" aria-hidden="true">
    <div className="pressing"><i>A</i></div><div className="pressing"><i>B</i></div>
  </div>;
}

export default function Analyzer() {
  const { locale, t } = useHomeLocale();
  const labels = studio(locale);
  const [a, setA] = useState<MeasurementResult | null>(null);
  const [b, setB] = useState<MeasurementResult | null>(null);
  const controlA = useRef<HTMLButtonElement>(null);
  const controlB = useRef<HTMLButtonElement>(null);
  const [playbackA, setPlaybackA] = useState<PlaybackState>('stopped');
  const [playbackB, setPlaybackB] = useState<PlaybackState>('stopped');
  const [second, showSecond] = useState(false);
  const previous = useRef<{id: 'A' | 'B'; stop: () => void} | null>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const zone = useRef<HTMLDivElement>(null);
  function listen(id: 'A' | 'B', stop: () => void) {
    if (previous.current?.id !== id) previous.current?.stop();
    previous.current = {id, stop};
  }
  useEffect(() => { observe('visit'); }, []);
  useEffect(() => { if (a && b) observe('compare'); }, [a,b]);
  const pair = a && b ? compare(a,b) : null;
  const shareable = a && (a.bpm || notation(a.key)) && (!second || b && (b.bpm || notation(b.key)));
  const delta = pair?.delta == null ? t.bpmUnclear : new Intl.NumberFormat(locale,{signDisplay:'exceptZero'}).format(pair.delta)+' BPM';
  return <div id="tool" className="studio" data-clarity-mask="true" data-tool="check-track" data-operation="analyze" data-capability="check-track">
    <div className="rack" id="check-track" ref={zone}>
      <Deck id="A" playback={playbackA} setPlayback={setPlaybackA} controls={controlA} publish={setA} listen={listen}/>
      {second ? <Deck id="B" playback={playbackB} setPlayback={setPlaybackB} controls={controlB} publish={setB} listen={listen} remove={() => {
        if (previous.current?.id === 'B') previous.current = null;
        showSecond(false); setB(null); setPlaybackB('stopped');
        requestAnimationFrame(() => (addRef.current ?? zone.current?.querySelector<HTMLButtonElement>('.choose-button'))?.focus());
      }}/> : <div className="cover">
        <Sleeve/>
        {a ? <button type="button" className="add" ref={addRef} onClick={() => {
          showSecond(true);
          requestAnimationFrame(() => zone.current?.querySelector<HTMLButtonElement>('[data-deck=B] .choose-button')?.focus());
        }}>＋ {t.compare}</button> : <a className="cover-title" href="/about/#tests">{labels.tests} ↗</a>}
        {a && <p>{labels.pairHelp}</p>}
      </div>}
    </div>
    {pair && a && b && <div className="comparison">
      <div className="pair-summary">
        {[a,b].map((m,i) => {
          const state = i ? playbackB : playbackA;
          const action = state === 'playing' ? t.pause : state === 'paused' ? t.resume : t.play;
          return <button key={i} type="button" onClick={() => (i ? controlB : controlA).current?.click()}>
            <span className="sr-only">{action} </span>
            <bdi dir="ltr"><span aria-hidden="true">{state === 'playing' ? 'Ⅱ' : '▶'}</span> {i ? 'B' : 'A'} · {m.bpm || '—'} BPM</bdi>
            <bdi>{formatKey(m.key,t.major,t.minor,t.keyUnclear)}</bdi>
          </button>;
        })}
      </div>
      <div role="status" className="difference">
      <bdi dir="ltr">B − A {delta}</bdi>
      {pair.factor && <bdi dir="ltr">B {pair.factor} = A</bdi>}
      <strong>{pair.relation === 'unknown' ? t.keyUnclear : t[pair.relation]}</strong>
      <span>{labels.check}</span>
      </div>
    </div>}
    {shareable && a ? <MixCard a={a} b={b}/> : null}
    {(a || b) && <div className="notes">
      <p>{t.playHint} {t.alternateHint}</p><p>{t.estimateNote} {second && labels.pairHelp}</p>
    </div>}
  </div>;
}
