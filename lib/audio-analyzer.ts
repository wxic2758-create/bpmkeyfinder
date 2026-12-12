// Pure client-safe audio decoding (PCM WAV fallback), deterministic sample WAV
// synthesis, and tempo/key measurement with zero Node or AudioContext
// dependencies.

export type DecodedAudio = {
  sampleRate: number;
  length: number;
  duration: number;
  channels: Float32Array[];
};

export type MeasurementResult = {
  bpm: number;
  alternateBpm: number;
  key: string;
  start: number;
  length: number;
  phase: number;
};

const PITCH_NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"] as const;

// Krumhansl-Schmuckler tonal key profiles (major, minor).
const KEY_PROFILES: readonly (readonly number[])[] = [
  [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
  [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17],
];

/**
 * Synthesizes a deterministic 16-second, 120 BPM, C major mono 16-bit PCM WAV
 * entirely in memory with zero network requests.
 */
export function synthesizeSampleWav(options?: { durationSec?: number; sampleRate?: number }): ArrayBuffer {
  const sampleRate = options?.sampleRate ?? 22050;
  const durationSec = options?.durationSec ?? 16;
  const totalSamples = Math.round(sampleRate * durationSec);
  const dataSize = totalSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeAscii(36, "data");
  view.setUint32(40, dataSize, true);

  // 120 BPM -> 0.5 s per beat. Harmonic palette firmly in C major.
  const beatDuration = 0.5;
  const twoPi = 2 * Math.PI;
  // Melodic pattern over 8 beats (C5, E5, G4, C5, F4, E4, G4, C5)
  const melodyHz = [523.251, 659.255, 391.995, 523.251, 349.228, 329.628, 391.995, 523.251];
  const bassHz = [130.813, 130.813, 195.998, 130.813, 174.614, 130.813, 195.998, 130.813];

  for (let i = 0; i < totalSamples; i += 1) {
    const t = i / sampleRate;
    const beatIndex = Math.floor(t / beatDuration);
    const beatPos = t - beatIndex * beatDuration;

    // Crisp percussive beat attack on every quarter note (0.5 s interval)
    const kickEnv = Math.exp(-beatPos * 28);
    const kickFreq = 58 + 75 * Math.exp(-beatPos * 45);
    const kick = Math.sin(twoPi * kickFreq * beatPos) * kickEnv * 0.42;

    // Short percussive click transient for unmistakable onset peak
    const clickEnv = beatPos < 0.012 ? Math.exp(-beatPos * 260) : 0;
    const click = Math.sin(twoPi * 1046.5 * beatPos) * clickEnv * 0.16;

    // Warm C major triad + root bass pulsed rhythmically on every beat
    const chordEnv = Math.min(1, beatPos * 80) * Math.exp(-beatPos * 4.2);
    const rootC4 = Math.sin(twoPi * 261.626 * t) * 0.24;
    const thirdE4 = Math.sin(twoPi * 329.628 * t) * 0.17;
    const fifthG4 = Math.sin(twoPi * 391.995 * t) * 0.19;
    const bass = Math.sin(twoPi * bassHz[beatIndex % bassHz.length] * t) * 0.2;
    const lead =
      Math.sin(twoPi * melodyHz[beatIndex % melodyHz.length] * t) * 0.11 * Math.exp(-beatPos * 5.5);

    const sample = Math.max(
      -0.98,
      Math.min(0.98, kick + click + (rootC4 + thirdE4 + fifthG4 + bass) * chordEnv + lead),
    );
    view.setInt16(44 + i * 2, Math.round(sample * 32767), true);
  }

  return buffer;
}

/**
 * Pure-JS PCM / IEEE-float WAV parser. Returns null when the input is not a
 * standard uncompressed RIFF/WAVE file so callers can fall back to Web Audio's
 * decodeAudioData (e.g., for MP3 or compressed WAV).
 */
export function parsePcmWav(buffer: ArrayBuffer): DecodedAudio | null {
  if (buffer.byteLength < 12) return null;
  const view = new DataView(buffer);
  const tag = (offset: number) =>
    String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3),
    );

  if (tag(0) !== "RIFF" || tag(8) !== "WAVE") return null;

  let audioFormat = 0;
  let numChannels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let blockAlign = 0;
  let dataOffset = -1;
  let dataSize = 0;

  let offset = 12;
  while (offset + 8 <= buffer.byteLength) {
    const chunkId = tag(offset);
    const chunkSize = view.getUint32(offset + 4, true);
    const chunkDataStart = offset + 8;
    const available = Math.min(chunkSize, Math.max(0, buffer.byteLength - chunkDataStart));

    if (chunkId === "fmt " && available >= 16) {
      audioFormat = view.getUint16(chunkDataStart, true);
      numChannels = view.getUint16(chunkDataStart + 2, true);
      sampleRate = view.getUint32(chunkDataStart + 4, true);
      blockAlign = view.getUint16(chunkDataStart + 12, true);
      bitsPerSample = view.getUint16(chunkDataStart + 14, true);
      if (audioFormat === 0xfffe && available >= 40) {
        // WAVE_FORMAT_EXTENSIBLE: subformat code sits at bytes 24..25
        audioFormat = view.getUint16(chunkDataStart + 24, true);
      }
    } else if (chunkId === "data") {
      dataOffset = chunkDataStart;
      dataSize = available;
      break;
    }

    offset = chunkDataStart + chunkSize + (chunkSize & 1);
  }

  // Only handle uncompressed integer PCM (1) or IEEE float (3).
  if ((audioFormat !== 1 && audioFormat !== 3) || numChannels < 1 || numChannels > 8 || sampleRate < 4000) {
    return null;
  }

  const bytesPerSample = Math.floor(bitsPerSample / 8);
  const frameBytes = blockAlign || bytesPerSample * numChannels;
  if (bytesPerSample < 1 || frameBytes < bytesPerSample * numChannels || dataOffset < 0) {
    return null;
  }

  if (audioFormat === 1 && ![8, 16, 24, 32].includes(bitsPerSample)) return null;
  if (audioFormat === 3 && bitsPerSample !== 32) return null;

  const frameCount = Math.floor(dataSize / frameBytes);
  const channels = Array.from({ length: numChannels }, () => new Float32Array(frameCount));

  for (let frame = 0; frame < frameCount; frame += 1) {
    const framePos = dataOffset + frame * frameBytes;
    for (let ch = 0; ch < numChannels; ch += 1) {
      const samplePos = framePos + ch * bytesPerSample;
      let val = 0;
      if (audioFormat === 3) {
        val = view.getFloat32(samplePos, true);
      } else if (bitsPerSample === 8) {
        val = (view.getUint8(samplePos) - 128) / 128;
      } else if (bitsPerSample === 16) {
        val = view.getInt16(samplePos, true) / 32768;
      } else if (bitsPerSample === 24) {
        const b0 = view.getUint8(samplePos);
        const b1 = view.getUint8(samplePos + 1);
        const b2 = view.getUint8(samplePos + 2);
        const raw = b0 | (b1 << 8) | (b2 << 16);
        val = (raw & 0x800000 ? raw | ~0xffffff : raw) / 8388608;
      } else if (bitsPerSample === 32) {
        val = view.getInt32(samplePos, true) / 2147483648;
      }
      channels[ch][frame] = Number.isFinite(val) ? val : 0;
    }
  }

  return {
    sampleRate,
    length: frameCount,
    duration: frameCount / sampleRate,
    channels,
  };
}

/**
 * Estimates BPM, alternate half/double-time BPM, musical key, and beat phase
 * over a steady representative passage of the decoded audio.
 */
export function measureAudio(audio: DecodedAudio): MeasurementResult {
  const sr = audio.sampleRate;
  if (!sr || !audio.length || !audio.channels.length) {
    throw new Error("Audio contains no samples.");
  }

  const start = Math.floor(Math.max(0, audio.duration - 16) * 0.4 * sr);
  const n = Math.min(audio.length - start, Math.round(16 * sr));
  if (n < Math.max(256, Math.round(0.25 * sr))) {
    throw new Error("Audio passage is too short to analyze.");
  }

  // Mix channels to mono over the analyzed passage.
  const mono = new Float32Array(n);
  const channelCount = audio.channels.length;
  let peak = 0;
  for (let i = 0; i < n; i += 1) {
    let sum = 0;
    for (let ch = 0; ch < channelCount; ch += 1) {
      sum += audio.channels[ch][start + i] ?? 0;
    }
    const v = sum / channelCount;
    mono[i] = v;
    const abs = Math.abs(v);
    if (abs > peak) peak = abs;
  }

  if (peak < 1e-6) {
    throw new Error("Audio passage is silent.");
  }

  // Smooth full-band power before finding attacks. Sampling just a few
  // points per frame can alias a sustained chord into a convincing pulse.
  const hop = Math.max(1, Math.round(sr / 200));
  const frameRate = sr / hop;
  const power = new Float64Array(Math.floor(n / hop));
  // First differences emphasize sharp transients that bass can mask.
  const treble = new Float64Array(power.length);
  // Give a soft kick its own evidence when a sustained chord masks the
  // broadband amplitude change. Three low-pass stages roll off the melody.
  const bass = new Float64Array(power.length);
  const coefficient = 1 - Math.exp((-2 * Math.PI * 130) / sr);
  let lo1 = 0,
    lo2 = 0,
    lo3 = 0;
  for (let i = 0; i < power.length; i++) {
    let sum = 0,
      high = 0,
      low = 0;
    for (let j = i * hop; j < (i + 1) * hop; j++) {
      sum += mono[j] ** 2;
      lo1 += coefficient * (mono[j] - lo1);
      lo2 += coefficient * (lo1 - lo2);
      lo3 += coefficient * (lo2 - lo3);
      low += lo3 * lo3;
      if (j > 0) high += (mono[j] - mono[j - 1]) ** 2;
    }
    bass[i] = low / hop;
    power[i] = sum / hop;
    treble[i] = high / hop;
  }
  // A 100 ms Hann envelope resolves repeated beats while suppressing
  // interference between sustained notes. Compare levels 25 ms apart.
  const radius = Math.round(0.05 * frameRate);
  const weights = Float64Array.from(
    { length: 2 * radius + 1 },
    (_, j) => (1 - Math.cos((Math.PI * j) / radius)) / (2 * radius),
  );
  const rise = Math.round(0.025 * frameRate);
  function attacks(band: Float64Array) {
    const envelope = new Float64Array(power.length);
    const onset = new Float64Array(power.length);
    let highEnergy = 0,
      lowEnergy = Infinity;
    for (let i = radius; i < power.length - radius; i++) {
      let energy = 0;
      for (let j = 0; j < weights.length; j++) energy += band[i - radius + j] * weights[j];
      const level = Math.sqrt(energy);
      envelope[i] = level;
      highEnergy = Math.max(highEnergy, level);
      lowEnergy = Math.min(lowEnergy, level);
      if (i >= radius + rise) onset[i] = Math.max(0, level - envelope[i - rise]);
    }

    const mean = onset.reduce((sum, value) => sum + value, 0) / onset.length;
    const variance = onset.reduce((sum, value) => sum + (value - mean) ** 2, 0) / onset.length;
    if (highEnergy - lowEnergy <= highEnergy * 0.02 || !variance) return new Float64Array(power.length);
    return onset.map((v) => (v - mean) / Math.sqrt(variance));
  }
  const onset = attacks(power);
  const high = attacks(treble);
  const low = attacks(bass);

  // 2. Autocorrelation of full-band and high-frequency attacks. Short
  // overlaps offer little evidence, especially around the 4 s input limit.
  // In short clips random correlations fluctuate more. Keep the 16 s
  // floor, scaling it up to 0.30 at the minimum 4 s duration.
  const durationScale = Math.sqrt((16 * sr) / n);
  const minSupport = 0.15 * durationScale;
  const minLag = Math.max(1, Math.round((frameRate * 60) / 195));
  const maxLag = Math.min(onset.length - 1, Math.round((frameRate * 60) / 55));
  const maxCalcLag = Math.min(Math.floor(onset.length * 0.75), maxLag * 4);
  const acfFull = new Float64Array(maxCalcLag + 2);

  for (let lag = minLag; lag <= maxCalcLag; lag += 1) {
    let sum = 0;
    const count = onset.length - lag;
    for (let i = lag; i < onset.length; i += 1) {
      sum += 0.42 * onset[i] * onset[i - lag] + 0.23 * high[i] * high[i - lag] + 0.35 * low[i] * low[i - lag];
    }
    acfFull[lag] = count > 0 ? sum / count : 0;
  }

  let bestScore = 0;
  let bestLag = 0;
  for (let lag = minLag; lag <= maxLag; lag += 1) {
    const candidateBpm = (60 * frameRate) / lag;
    if (Math.round(candidateBpm) < 60 || Math.round(candidateBpm) > 190) continue;
    const base = acfFull[lag];
    if (base < minSupport) continue;
    // Only score local maxima of the raw autocorrelation so the tempo prior
    // resolves octave ambiguity without pulling the peak lag off-center.
    const isLocalPeak =
      base > 0 &&
      base >= acfFull[Math.max(minLag, lag - 1)] &&
      base >= acfFull[Math.min(maxCalcLag, lag + 1)];
    if (!isLocalPeak) continue;

    const doubleLag = lag * 2;
    const harmonic = doubleLag <= maxCalcLag ? acfFull[doubleLag] : 0;
    // A broad preference around 105 BPM helps resolve octave ambiguity.
    const octaveDelta = Math.log2(candidateBpm / 105);
    const prior = Math.exp(-0.5 * (octaveDelta / 0.72) ** 2);
    // If every intervening beat has essentially the same support, the
    // longer lag is probably just counting every other attack.
    const fourth = acfFull[lag * 4] ?? 0;
    const threshold = 0.9 * Math.max(base, harmonic, fourth);
    // The lower edge also admits a third of a fast pulse. Penalize a
    // three-beat lag only when both intervening attacks are as regular.
    const near = (at: number) => Math.max(acfFull[Math.floor(at)], acfFull[Math.ceil(at)]);
    const repeated =
      (candidateBpm * 2 <= 190 && near(lag / 2) >= threshold) ||
      (candidateBpm * 3 <= 190 && near(lag / 3) >= threshold && near((2 * lag) / 3) >= threshold);
    const score = (base + 0.5 * harmonic + 0.5 * fourth) * prior * (repeated ? 0.5 : 1);
    if (score > bestScore) {
      bestScore = score;
      bestLag = lag;
    }
  }

  let bpm = 0;
  // Require support above the chance overlap of unrelated positive attacks.
  const support = acfFull[bestLag];
  if (bestLag > 0) {
    // Parabolic refinement around peak lag for sub-frame BPM accuracy.
    let refinedLag = bestLag;
    if (bestLag > minLag && bestLag < maxLag) {
      const y0 = acfFull[bestLag - 1];
      const y1 = acfFull[bestLag];
      const y2 = acfFull[bestLag + 1];
      const denom = y0 - 2 * y1 + y2;
      if (Math.abs(denom) > 1e-12) {
        const delta = Math.max(-0.5, Math.min(0.5, (0.5 * (y0 - y2)) / denom));
        refinedLag = bestLag + delta;
      }
    }
    // Pool phase evidence across several beats to limit rounding drift.
    let weightedLag = refinedLag * support,
      weight = support;
    for (let multiple = 2; multiple <= 4; multiple++) {
      const center = Math.round(refinedLag * multiple);
      if (center + multiple > maxCalcLag) break;
      let best = center;
      for (let i = center - multiple; i <= center + multiple; i++) if (acfFull[i] > acfFull[best]) best = i;
      if (acfFull[best] > minSupport) {
        weightedLag += best * acfFull[best];
        weight += multiple * acfFull[best];
      }
    }
    bpm = Math.round((60 * frameRate) / (weightedLag / weight));
  }

  const alternateBpm = bpm ? bpm * (bpm >= 100 ? 0.5 : 2) : 0;

  // Estimate beat phase by folding onset energy modulo the beat period.
  let phase = 0;
  if (bpm > 0 && onset.length > 0) {
    const periodFrames = (60 * frameRate) / bpm;
    const bins = new Float64Array(Math.ceil(periodFrames));
    for (let i = 0; i < onset.length; i += 1) {
      bins[Math.floor(i % periodFrames)] += 0.42 * onset[i] + 0.23 * high[i] + 0.35 * low[i];
    }
    let bestBin = 0;
    let bestBinVal = -1;
    for (let b = 0; b < periodFrames; b += 1) {
      if (bins[b] > bestBinVal) {
        bestBinVal = bins[b];
        bestBin = b;
      }
    }
    // A positive rise from a centered window leads the physical attack.
    phase = (((bestBin + Math.round(rise / 2)) % periodFrames) * hop) / sr;
  }

  // 3. Chroma estimation via Hann-windowed Goertzel filters across MIDI 36..83.
  const chroma = new Float64Array(12);
  const spectrum = new Float64Array(48);
  const step = Math.max(1, Math.floor(sr / 11025));
  const effSr = sr / step;
  const winSamples = Math.min(n, Math.max(1024, Math.round(0.375 * sr)));
  const decimatedWin = Math.floor(winSamples / step);
  const hann = new Float32Array(decimatedWin);
  for (let j = 0; j < decimatedWin; j += 1) {
    hann[j] = 0.5 * (1 - Math.cos((2 * Math.PI * j) / Math.max(1, decimatedWin - 1)));
  }

  // Average the samples within a step to limit high-frequency foldover.
  const reduced = new Float32Array(Math.floor(n / step));
  for (let i = 0; i < reduced.length; i++) {
    let sum = 0;
    for (let j = 0; j < step; j++) sum += mono[i * step + j];
    reduced[i] = sum / step;
  }
  const maxWindows = 36;
  const windowStarts: number[] = [];
  if (n <= winSamples) {
    windowStarts.push(0);
  } else {
    const stride = Math.max(1, Math.floor((n - winSamples) / Math.max(1, maxWindows - 1)));
    for (let pos = 0; pos + winSamples <= n && windowStarts.length < maxWindows; pos += stride) {
      windowStarts.push(Math.floor(pos / step));
    }
  }

  for (let midi = 36; midi < 84; midi += 1) {
    const freq = 440 * 2 ** ((midi - 69) / 12);
    if (freq >= effSr * 0.45) continue;
    const coeff = 2 * Math.cos((2 * Math.PI * freq) / effSr);
    let noteEnergy = 0;
    for (const wStart of windowStarts) {
      let s1 = 0;
      let s2 = 0;
      for (let j = 0; j < decimatedWin; j += 1) {
        const v = reduced[wStart + j] * hann[j] + coeff * s1 - s2;
        s2 = s1;
        s1 = v;
      }
      const magSq = Math.max(0, s1 * s1 + s2 * s2 - coeff * s1 * s2);
      noteEnergy += Math.sqrt(magSq);
    }
    spectrum[midi - 36] = noteEnergy;
  }

  // A lone recurring drum or a single note can correlate strongly with a
  // key template despite carrying no major/minor information. Count only
  // separate spectral peaks, combining octaves of the same pitch class.
  const loudest = Math.max(...spectrum);
  const pitches = new Set<number>();
  const bassOnly = !spectrum.subarray(12).some((v) => v > loudest * 0.12);
  for (let i = 0; i < spectrum.length; i++) {
    const energy = spectrum[i];
    if (energy > loudest * 0.06 && energy > (spectrum[i - 1] || 0) && energy >= (spectrum[i + 1] || 0)) {
      pitches.add(i % 12);
    }
    // Reduce bleed from the kick while preserving low-register harmony.
    chroma[i % 12] += energy * (i < 12 && !bassOnly ? 0.25 : 1);
  }

  const chromaMean = chroma.reduce((acc, v) => acc + v, 0) / 12;
  const chromaNorm = Math.sqrt(chroma.reduce((acc, v) => acc + (v - chromaMean) ** 2, 0));

  let bestKeyScore = 0,
    bestFit = 0;
  let key = "Key unclear";
  if (chromaNorm > 1e-6) {
    for (let tonic = 0; tonic < 12; tonic += 1) {
      KEY_PROFILES.forEach((profile, modeIndex) => {
        const profileMean = profile.reduce((acc, v) => acc + v, 0) / 12;
        const profileNorm = Math.sqrt(profile.reduce((acc, v) => acc + (v - profileMean) ** 2, 0));
        let dot = 0;
        for (let i = 0; i < 12; i += 1) {
          dot += (chroma[i] - chromaMean) * (profile[(12 + i - tonic) % 12] - profileMean);
        }
        const corr = dot / (chromaNorm * profileNorm);
        // The tonic and fifth are common to both modes. Favor the third
        // that actually occurs when two profile correlations are close.
        const third = chroma[(tonic + (modeIndex ? 3 : 4)) % 12];
        const competing = chroma[(tonic + (modeIndex ? 4 : 3)) % 12];
        const modeEvidence = (third - competing) / (third + competing + chromaMean);
        const triad = Math.cbrt(chroma[tonic] * third * chroma[(tonic + 7) % 12]) / chromaMean;
        const fit = corr + 0.12 * modeEvidence + 0.09 * triad;
        if (fit > bestFit) {
          bestFit = fit;
          bestKeyScore = corr;
          key = `${PITCH_NAMES[tonic]} ${modeIndex === 0 ? "major" : "minor"}`;
        }
      });
    }
  }

  const strongest = Math.max(...chroma);
  if (
    pitches.size < 3 ||
    bestKeyScore < 0.48 ||
    chromaNorm < 0.45 * chromaMean ||
    strongest > 7.8 * chromaMean
  )
    key = "Key unclear";
  return {
    bpm,
    alternateBpm,
    key,
    start: start / sr,
    length: n / sr,
    phase,
  };
}
