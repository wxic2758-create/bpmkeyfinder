'use client';

import { useEffect, useRef, useState } from 'react';
import {
  measureAudio,
  parsePcmWav,
  synthesizeSampleWav,
  type DecodedAudio,
  type MeasurementResult,
} from '../../lib/audio-analyzer';

type OutputState = 'idle' | 'running' | 'success' | 'error';

type WebkitAudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
  webkitOfflineAudioContext?: typeof OfflineAudioContext;
};

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const w = window as WebkitAudioWindow;
  return window.AudioContext ?? w.webkitAudioContext ?? null;
}

function getOfflineAudioContextCtor(): typeof OfflineAudioContext | null {
  if (typeof window === 'undefined') return null;
  const w = window as WebkitAudioWindow;
  return window.OfflineAudioContext ?? w.webkitOfflineAudioContext ?? null;
}

function audioBufferToDecoded(buffer: AudioBuffer): DecodedAudio {
  const channels: Float32Array[] = [];
  for (let ch = 0; ch < buffer.numberOfChannels; ch += 1) {
    channels.push(new Float32Array(buffer.getChannelData(ch)));
  }
  return {
    sampleRate: buffer.sampleRate,
    length: buffer.length,
    duration: buffer.duration,
    channels,
  };
}

async function decodeAudioBytes(bytes: ArrayBuffer): Promise<DecodedAudio> {
  // Fast, deterministic pure-JS path for uncompressed PCM / IEEE-float WAV files.
  const wav = parsePcmWav(bytes);
  if (wav) {
    if (!wav.length) throw new Error('Empty WAV audio.');
    return wav;
  }

  // Headless-friendly Web Audio decoding via OfflineAudioContext first.
  const OfflineCtor = getOfflineAudioContextCtor();
  if (OfflineCtor) {
    try {
      const offline = new OfflineCtor(1, 1, 44100);
      const decoded = await offline.decodeAudioData(bytes.slice(0));
      if (!decoded.length) throw new Error('Empty audio buffer.');
      return audioBufferToDecoded(decoded);
    } catch {
      // Fall through to AudioContext fallback below.
    }
  }

  const CtxCtor = getAudioContextCtor();
  if (CtxCtor) {
    const tempCtx = new CtxCtor();
    try {
      const decoded = await tempCtx.decodeAudioData(bytes.slice(0));
      if (!decoded.length) throw new Error('Empty audio buffer.');
      return audioBufferToDecoded(decoded);
    } finally {
      void tempCtx.close().catch(() => {});
    }
  }

  throw new Error('Unsupported or unreadable audio format.');
}

export default function Analyzer() {
  const [file, setFile] = useState<File | null>(null);
  const [trackLabel, setTrackLabel] = useState<string>('');
  const [outputState, setOutputState] = useState<OutputState>('idle');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [result, setResult] = useState<MeasurementResult | null>(null);
  const [playing, setPlaying] = useState(false);
  const [alt, setAlt] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const decodedRef = useRef<DecodedAudio | null>(null);
  const srcRef = useRef<AudioBufferSourceNode | null>(null);
  const busRef = useRef<GainNode | null>(null);
  const oscsRef = useRef<OscillatorNode[]>([]);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seqRef = useRef(0);

  function stopPlayback() {
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (srcRef.current) {
      srcRef.current.onended = null;
      try {
        srcRef.current.stop();
      } catch {
        // Ignore already-stopped source nodes.
      }
      srcRef.current = null;
    }
    for (const osc of oscsRef.current) {
      try {
        osc.stop();
      } catch {
        // Ignore already-stopped oscillators.
      }
      osc.disconnect();
    }
    oscsRef.current = [];
    if (busRef.current) {
      busRef.current.disconnect();
      busRef.current = null;
    }
    setPlaying(false);
  }

  function releaseAudio() {
    seqRef.current += 1;
    stopPlayback();
    decodedRef.current = null;
    if (ctxRef.current) {
      void ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
    }
    setResult(null);
    setAlt(false);
    setOutputState('idle');
    setStatusMessage('');
  }

  useEffect(() => {
    return () => {
      seqRef.current += 1;
      stopPlayback();
      if (ctxRef.current) {
        void ctxRef.current.close().catch(() => {});
        ctxRef.current = null;
      }
    };
  }, []);

  async function runAnalysis(bytesPromise: Promise<ArrayBuffer>, label: string) {
    releaseAudio();
    const runId = seqRef.current;
    setTrackLabel(label);
    setOutputState('running');
    setStatusMessage('Decoding audio…');

    try {
      const bytes = await bytesPromise;
      if (runId !== seqRef.current) return;
      const decoded = await decodeAudioBytes(bytes);
      if (runId !== seqRef.current) return;

      setStatusMessage('Measuring beat and pitch…');
      await new Promise((resolve) => setTimeout(resolve, 16));
      if (runId !== seqRef.current) return;

      const measured = measureAudio(decoded);
      if (runId !== seqRef.current) return;

      decodedRef.current = decoded;
      setResult(measured);
      setOutputState('success');
      setStatusMessage('');
    } catch {
      if (runId === seqRef.current) {
        decodedRef.current = null;
        setResult(null);
        setOutputState('error');
        setStatusMessage('Could not read audio samples. Choose a playable MP3 or WAV file.');
      }
    }
  }

  function createSampleTrack(): { file: File; bytes: ArrayBuffer } {
    const bytes = synthesizeSampleWav({ durationSec: 16, sampleRate: 22050 });
    const sampleFile = new File([bytes], 'sample-120bpm-c-major.wav', { type: 'audio/wav' });
    return { file: sampleFile, bytes };
  }

  async function handleAnalyze() {
    const selectedFile = file ?? inputRef.current?.files?.[0] ?? null;
    if (selectedFile) {
      if (!file) setFile(selectedFile);
      await runAnalysis(selectedFile.arrayBuffer(), selectedFile.name);
      return;
    }

    // No file chosen yet: automatically synthesize and analyze the built-in sample track.
    const sample = createSampleTrack();
    setFile(sample.file);
    await runAnalysis(Promise.resolve(sample.bytes), 'Built-in sample (120 BPM · C major)');
  }

  async function handleTrySample() {
    if (inputRef.current) {
      inputRef.current.value = '';
    }
    const sample = createSampleTrack();
    setFile(sample.file);
    await runAnalysis(Promise.resolve(sample.bytes), 'Built-in sample (120 BPM · C major)');
  }

  function handleReset() {
    if (inputRef.current) {
      inputRef.current.value = '';
    }
    setFile(null);
    setTrackLabel('');
    releaseAudio();
  }

  function play(useAlternate: boolean) {
    stopPlayback();
    const decoded = decodedRef.current;
    if (!decoded || !result) return;

    const CtxCtor = getAudioContextCtor();
    if (!CtxCtor) {
      setPlaying(true);
      fallbackTimerRef.current = setTimeout(() => {
        setPlaying(false);
        fallbackTimerRef.current = null;
      }, Math.max(500, Math.round(result.length * 1000)));
      return;
    }

    try {
      let ctx = ctxRef.current;
      if (!ctx || ctx.state === 'closed') {
        ctx = new CtxCtor();
        ctxRef.current = ctx;
      }
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      const audioBuffer = ctx.createBuffer(decoded.channels.length, decoded.length, decoded.sampleRate);
      for (let ch = 0; ch < decoded.channels.length; ch += 1) {
        audioBuffer.getChannelData(ch).set(decoded.channels[ch]);
      }

      const bus = ctx.createGain();
      bus.gain.value = 0.9;
      bus.connect(ctx.destination);
      busRef.current = bus;

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(bus);
      srcRef.current = source;

      const startAt = ctx.currentTime + 0.04;
      source.start(startAt, result.start, result.length);

      const clickBpm = useAlternate ? result.alternateBpm : result.bpm;
      const scheduledOscs: OscillatorNode[] = [];
      if (clickBpm > 0) {
        const beatInterval = 60 / clickBpm;
        for (let t = result.phase; t < result.length; t += beatInterval) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.frequency.value = useAlternate ? 1040 : 1320;
          gain.gain.setValueAtTime(0.16, startAt + t);
          gain.gain.exponentialRampToValueAtTime(0.001, startAt + t + 0.028);
          osc.connect(gain);
          gain.connect(bus);
          osc.start(startAt + t);
          osc.stop(startAt + t + 0.03);
          scheduledOscs.push(osc);
        }
      }
      oscsRef.current = scheduledOscs;

      source.onended = () => {
        srcRef.current = null;
        oscsRef.current = [];
        if (busRef.current === bus) {
          bus.disconnect();
          busRef.current = null;
        }
        setPlaying(false);
      };

      setPlaying(true);
    } catch {
      setPlaying(false);
    }
  }

  function handleSelectClicks(useAlternate: boolean) {
    setAlt(useAlternate);
    if (playing) {
      play(useAlternate);
    }
  }

  const isRunning = outputState === 'running';

  return (
    <div id="tool">
      <section
        id="check-track"
        className="tool-panel"
        data-tool="check-track"
        data-capability="check-track"
        data-operation="analyze"
      >
        <h2>Check BPM and key</h2>
        <div className="tool-controls">
          <label className="file-picker" htmlFor="track">
            <span>Choose audio file</span>
            <input
              ref={inputRef}
              id="track"
              data-tool-input="track"
              type="file"
              accept=".mp3,.wav,audio/mpeg,audio/wav"
              onChange={(e) => {
                releaseAudio();
                const picked = e.target.files?.[0] ?? null;
                setFile(picked);
                setTrackLabel(picked ? picked.name : '');
              }}
            />
          </label>
          <div className="tool-actions">
            <button
              type="button"
              className="primary"
              data-tool-run="check-track"
              disabled={isRunning}
              onClick={() => void handleAnalyze()}
            >
              Check BPM and key
            </button>
            <button
              type="button"
              data-tool-sample="check-track"
              disabled={isRunning}
              onClick={() => void handleTrySample()}
            >
              Try sample track
            </button>
            {file || result || outputState === 'error' ? (
              <button type="button" onClick={handleReset} disabled={isRunning}>
                Reset
              </button>
            ) : null}
          </div>
        </div>

        <div
          role="status"
          aria-live="polite"
          className="tool-output"
          data-tool-output="check-track"
          data-state={outputState}
        >
          {outputState === 'success' && result ? (
            <>
              <div className="tool-metrics">
                <strong className="tool-readout">
                  {result.bpm ? `${result.bpm} BPM` : 'Tempo unclear'} · {result.key}
                </strong>
                {trackLabel ? <span className="tool-track-name">{trackLabel}</span> : null}
              </div>
              <p className="tool-passage">
                Original passage: {result.start.toFixed(1)}–{(result.start + result.length).toFixed(1)} s
                {result.bpm ? ` · Primary ${result.bpm} BPM / Alternate ${result.alternateBpm} BPM` : ''}
              </p>
              <div className="tool-playback">
                <button
                  type="button"
                  className="primary"
                  onClick={() => (playing ? stopPlayback() : play(alt))}
                >
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  data-clicks="primary"
                  aria-pressed={!alt}
                  onClick={() => handleSelectClicks(false)}
                >
                  Primary clicks
                </button>
                <button
                  type="button"
                  data-clicks="alternate"
                  aria-pressed={alt}
                  onClick={() => handleSelectClicks(true)}
                >
                  Alternate clicks
                </button>
              </div>
            </>
          ) : outputState === 'running' ? (
            <p className="tool-status-note">{statusMessage || 'Analyzing audio…'}</p>
          ) : outputState === 'error' ? (
            <p className="tool-status-note">
              {statusMessage || 'Could not read audio samples. Choose a playable MP3 or WAV file.'}
            </p>
          ) : (
            <p className="tool-status-note">
              {file
                ? `Ready to analyze ${file.name}. Click Check BPM and key to measure tempo and key.`
                : 'Choose an MP3 or WAV file, or click Try sample track to test beat clicks over a built-in recording.'}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
