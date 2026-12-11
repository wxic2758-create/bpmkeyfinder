'use client';

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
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
    channels: Array.from({ length: buffer.numberOfChannels }, (_, ch) => new Float32Array(buffer.getChannelData(ch))),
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

function formatKey(key: string, major: string, minor: string, unclear: string) {
  if (key === 'Key unclear') return unclear;
  const match = /^(.+) (major|minor)$/.exec(key);
  return match ? `${match[1]} ${match[2] === 'major' ? major : minor}` : key;
}

export default function Analyzer() {
  const { locale, t } = useHomeLocale();
  const [file, setFile] = useState<File | null>(null);
  const [fileSource, setFileSource] = useState<AudioSourceKind>('upload');
  const [outputState, setOutputState] = useState<OutputState>('idle');
  const [statusKey, setStatusKey] = useState<HomeStringKey | null>(null);
  const [result, setResult] = useState<MeasurementResult | null>(null);
  const [playback, setPlayback] = useState<PlaybackState>('stopped');
  const [alternate, setAlternate] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState(false);
  const [noticeKey, setNoticeKey] = useState<HomeStringKey | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const chooseRef = useRef<HTMLButtonElement>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const decodedRef = useRef<DecodedAudio | null>(null);
  const srcRef = useRef<AudioBufferSourceNode | null>(null);
  const clickNodesRef = useRef<OscillatorNode[]>([]);
  const workerRef = useRef<Worker | null>(null);
  const workerRejectRef = useRef<((error: Error) => void) | null>(null);
  const seqRef = useRef(0);

  function stopPlayback() {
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
    setAlternate(false);
    setCopied(false);
    setNoticeKey(null);
    setStatusKey(null);
  }

  useEffect(() => () => {
    seqRef.current += 1;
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
  }

  async function runAnalysis(selected: File | null = file, source: AudioSourceKind = fileSource) {
    if (!selected) { setOutputState('error'); setStatusKey('errorNoFile'); return; }
    const issue = validateFile(selected);
    if (issue) { setOutputState('error'); setStatusKey(issue); return; }
    clearAnalysis();
    const runId = seqRef.current;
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
        worker.postMessage(passage, passage.channels.map((channel) => channel.buffer));
      });
      if (seqRef.current !== runId) return;
      workerRejectRef.current = null;
      decodedRef.current = decoded;
      measured.start += passageStart / decoded.sampleRate;
      setResult(measured);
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
    const bytes = synthesizeSampleWav({ durationSec: 16, sampleRate: 22050 });
    const sample = new File([bytes], 'sample-120bpm-c-major.wav', { type: 'audio/wav' });
    if (inputRef.current) inputRef.current.value = '';
    selectFile(sample, 'sample');
    void runAnalysis(sample, 'sample');
  }

  function reset() {
    if (inputRef.current) inputRef.current.value = '';
    selectFile(null);
    chooseRef.current?.focus();
  }

  function cancel() {
    if (outputState !== 'running') return;
    clearAnalysis();
    setOutputState(file ? 'ready' : 'idle');
  }

  function onPicked(event: ChangeEvent<HTMLInputElement>) {
    selectFile(event.target.files?.[0] ?? null);
  }

  function onDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDragging(false);
    const files = Array.from(event.dataTransfer.files);
    if (files.length > 1) { clearAnalysis(); setFile(null); setOutputState('error'); setStatusKey('errorMultiple'); return; }
    if (inputRef.current) inputRef.current.value = '';
    selectFile(files[0] ?? null);
  }

  async function startPlayback(useAlternate: boolean) {
    stopPlayback();
    if (!result || !decodedRef.current) return;
    const playbackRunId = seqRef.current;
    const Ctor = audioContextCtor();
    if (!Ctor) { setNoticeKey('errorPlayback'); return; }
    try {
      let ctx = ctxRef.current;
      if (!ctx || ctx.state === 'closed') { ctx = new Ctor(); ctxRef.current = ctx; }
      await ctx.resume();
      if (playbackRunId !== seqRef.current || !decodedRef.current) return;
      const decoded = decodedRef.current;
      const first = Math.round(result.start * decoded.sampleRate);
      const count = Math.min(decoded.length - first, Math.round(result.length * decoded.sampleRate));
      const passage = ctx.createBuffer(decoded.channels.length, count, decoded.sampleRate);
      for (let ch = 0; ch < decoded.channels.length; ch++) passage.copyToChannel(new Float32Array(decoded.channels[ch].subarray(first, first + count)), ch);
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
      if (clickBpm > 0) {
        for (let offset = result.phase; offset < result.length; offset += 60 / clickBpm) {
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
      source.onended = () => { if (srcRef.current === source) { srcRef.current = null; setPlayback('stopped'); bus.disconnect(); } };
      source.start(startAt);
      setNoticeKey(null);
      setPlayback('playing');
      trackEvent('check_play', { clicks: useAlternate ? 'alternate' : 'primary' });
    } catch { stopPlayback(); setNoticeKey('errorPlayback'); }
  }

  async function togglePlayback() {
    const ctx = ctxRef.current;
    if (playback === 'playing' && ctx) {
      try { await ctx.suspend(); setPlayback('paused'); }
      catch { setNoticeKey('errorPlayback'); }
    } else if (playback === 'paused' && ctx) {
      try { await ctx.resume(); setPlayback('playing'); }
      catch { setNoticeKey('errorPlayback'); }
    } else void startPlayback(alternate);
  }

  function chooseClicks(value: boolean) {
    setAlternate(value);
    if (playback !== 'stopped') void startPlayback(value);
  }

  async function copyResult() {
    if (!result) return;
    const key = formatKey(result.key, t.major, t.minor, t.keyUnclear);
    const text = `${result.bpm ? `${result.bpm} BPM` : t.bpmUnclear} · ${key}`;
    try { await navigator.clipboard.writeText(text); setCopied(true); setNoticeKey(null); }
    catch { setNoticeKey('errorCopy'); }
  }

  const localizedKey = result ? formatKey(result.key, t.major, t.minor, t.keyUnclear) : '';
  const number = (value: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value);
  const isRunning = outputState === 'running';
  const status = statusKey ? t[statusKey] : '';
  const [readyBefore, readyAfter] = t.readyStatus.split('{name}');
  return <div id="tool" className="analyzer-wrap">
    <section id="check-track" className="tool-panel" data-tool="check-track" data-capability="check-track" data-operation="analyze" aria-labelledby="tool-title">
      <div className="tool-heading"><div><p className="tool-kicker">01 / {t.toolKicker}</p><h2 id="tool-title">{t.toolTitle}</h2><p>{t.toolLead}</p></div><span className="tool-wave" aria-hidden="true"><i/><i/><i/><i/><i/><i/><i/><i/><i/></span></div>
      <div className="tool-controls">
        <div className="dropzone" data-dragging={dragging} onDragEnter={(e) => { e.preventDefault(); setDragging(true); }} onDragOver={(e) => e.preventDefault()} onDragLeave={(e) => { e.preventDefault(); setDragging(false); }} onDrop={onDrop}>
          <div className="drop-icon" aria-hidden="true">↥</div>
          <div className="drop-copy"><strong>{t.dropTitle}</strong><span>{t.dropHint}</span></div>
          <button ref={chooseRef} type="button" className="choose-button" onClick={() => inputRef.current?.click()}>{t.chooseFile}</button>
          <input ref={inputRef} type="file" accept=".mp3,.wav,audio/mpeg,audio/wav" onChange={onPicked} aria-label={t.chooseFile} data-tool-input="track" />
        </div>
        <p className="file-rules">{t.fileRules}</p>
        {file ? <p className="selected-file"><span aria-hidden="true">♫</span><bdi>{fileSource === 'sample' ? t.sampleName : file.name}</bdi></p> : null}
        <div className="tool-actions">
          <button type="button" className="primary" data-tool-run="check-track" disabled={isRunning} onClick={() => void runAnalysis()}>{t.analyze}</button>
          <button type="button" data-tool-sample="check-track" onClick={trySample}>{t.sample}</button>
          {isRunning ? <button type="button" onClick={cancel}>{t.cancel}</button> : null}
          {!isRunning && file && outputState !== 'idle' ? <button type="button" className="quiet-button" onClick={reset}>{t.reset}</button> : null}
        </div>
      </div>
      <div role="status" aria-live="polite" className="tool-output" data-tool-output="check-track" data-state={outputState}>
        {outputState === 'success' && result ? <div className="result-layout">
          <div className="result-topline"><span>{t.resultHeading}</span><bdi>{fileSource === 'sample' ? t.sampleName : file?.name}</bdi></div>
          <div className="tool-metrics"><div className="metric"><span>{t.bpmLabel}</span><strong>{result.bpm ? number(result.bpm) : t.bpmUnclear}</strong><small>{result.bpm ? 'BPM' : ''}</small></div><div className="metric"><span>{t.keyLabel}</span><strong><bdi>{localizedKey}</bdi></strong></div></div>
          <p className="tool-passage">{interpolate(t.passageLabel, { start: number(result.start), end: number(result.start + result.length) })}</p>
          {result.bpm ? <div className="alternate-note"><strong>{t.alternateLabel}: {number(result.alternateBpm)} BPM</strong><span>{t.alternateHint}</span></div> : null}
          <p className="estimate-note">{t.estimateNote}</p>
          <div className="playback-card"><div><h3>{t.playHeading}</h3><p>{t.playHint}</p></div><div className="tool-playback"><button type="button" className="primary" onClick={() => void togglePlayback()}>{playback === 'playing' ? t.pause : playback === 'paused' ? t.resume : t.play}</button>{result.bpm ? <div className="click-options" role="group" aria-label={t.alternateLabel}><button type="button" data-clicks="primary" aria-pressed={!alternate} onClick={() => chooseClicks(false)}>{interpolate(t.primaryClicks, { bpm: number(result.bpm) })}</button><button type="button" data-clicks="alternate" aria-pressed={alternate} onClick={() => chooseClicks(true)}>{interpolate(t.alternateClicks, { bpm: number(result.alternateBpm) })}</button></div> : null}</div></div>
          <div className="result-actions"><button type="button" onClick={() => void copyResult()}>{copied ? t.copied : t.copy}</button><button type="button" onClick={() => void runAnalysis()}>{t.reanalyze}</button></div>
        </div> : outputState === 'running' ? <p className="tool-status-note"><span className="status-spinner" aria-hidden="true"/>{status || t.measuring}</p> : outputState === 'error' ? <p className="tool-status-note">{status}</p> : <p className="tool-status-note">{outputState === 'ready' && file ? <>{readyBefore}<bdi>{fileSource === 'sample' ? t.sampleName : file.name}</bdi>{readyAfter}</> : t.emptyStatus}</p>}
      </div>
      {noticeKey ? <p className="tool-notice" role="alert">{t[noticeKey]}</p> : null}
    </section>
  </div>;
}
