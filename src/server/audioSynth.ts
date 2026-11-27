import type { AudioProfileJson } from '../db/schema.ts';

const SAMPLE_RATE = 22050; // Crisp 22.05kHz stereo WAV (~2.6MB for 30s, ultra-fast synthesis & seeking)
const NUM_CHANNELS = 2;
const BITS_PER_SAMPLE = 16;

const wavCache = new Map<string, Buffer>();

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function softClip(x: number): number {
  return Math.tanh(x * 0.85);
}

function hashStep(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function synthesizeTrackWav(slug: string, profile: AudioProfileJson, durationSeconds = 30): Buffer {
  const cached = wavCache.get(slug);
  if (cached) return cached;

  const clampedDuration = Math.max(18, Math.min(45, durationSeconds));
  const totalSamples = SAMPLE_RATE * clampedDuration;
  const dataSize = totalSamples * NUM_CHANNELS * (BITS_PER_SAMPLE / 8);
  const buffer = Buffer.alloc(44 + dataSize);

  // Write RIFF/WAV header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(NUM_CHANNELS, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * NUM_CHANNELS * (BITS_PER_SAMPLE / 8), 28);
  buffer.writeUInt16LE(NUM_CHANNELS * (BITS_PER_SAMPLE / 8), 32);
  buffer.writeUInt16LE(BITS_PER_SAMPLE, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  const bpm = profile.tempoBpm || 112;
  const beatDuration = 60 / bpm;
  const stepDuration = beatDuration / 4; // 16th note
  const baseMidi = Math.round(69 + 12 * Math.log2((profile.keyFreq || 220) / 440));
  const chords = profile.chordDegrees?.length ? profile.chordDegrees : [0, 5, 7, 3];
  const style = profile.style || 'afrobeats';

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;
    const stepIndex = Math.floor(t / stepDuration);
    const stepTime = t - stepIndex * stepDuration;
    const step16 = stepIndex % 16;
    const barIndex = Math.floor(stepIndex / 16);
    const rootOffset = chords[barIndex % chords.length];
    const chordRootMidi = baseMidi + rootOffset;

    // Warm Pad / Electric Piano Chord (triad + 7th)
    const chordEnv = Math.min(1, (t % (stepDuration * 16)) * 4) * Math.exp(-((t % (stepDuration * 16)) * 0.6));
    const intervals = style === 'jazz' || style === 'rnb' ? [0, 3, 7, 10] : [0, 4, 7, 11];
    let padL = 0;
    let padR = 0;
    for (let c = 0; c < intervals.length; c++) {
      const f = midiToFreq(chordRootMidi + intervals[c]);
      const wave =
        Math.sin(2 * Math.PI * f * t) * 0.65 +
        Math.sin(2 * Math.PI * f * 2 * t) * 0.2 +
        Math.sin(2 * Math.PI * f * 3 * t) * 0.08;
      const pan = c % 2 === 0 ? 0.62 : 0.38;
      padL += wave * pan * 0.14 * (0.45 + 0.55 * chordEnv);
      padR += wave * (1 - pan) * 0.14 * (0.45 + 0.55 * chordEnv);
    }

    // Bass / Log-Drum Groove
    let bass = 0;
    const isBassHit =
      style === 'amapiano'
        ? step16 === 0 || step16 === 3 || step16 === 6 || step16 === 10 || step16 === 14
        : style === 'afrobeats'
          ? step16 === 0 || step16 === 3 || step16 === 8 || step16 === 11
          : step16 % 4 === 0 || step16 === 10;

    if (isBassHit) {
      const bassFreq = midiToFreq(chordRootMidi - 24);
      const decay = style === 'amapiano' ? 9.5 : 7.0;
      const punch = style === 'amapiano' ? Math.exp(-stepTime * 45) * 45 : Math.exp(-stepTime * 35) * 20;
      bass = Math.sin(2 * Math.PI * (bassFreq + punch) * t) * Math.exp(-stepTime * decay) * 0.38;
    }

    // Melodic Pluck / Marimba / Synth Arp
    let leadL = 0;
    let leadR = 0;
    const arpPattern = [0, 7, 12, 7, 4, 12, 7, 10, 0, 7, 14, 12, 7, 4, 10, 7];
    const playLead =
      style === 'electronic' || style === 'pop' || style === 'kpop'
        ? step16 % 2 === 0
        : step16 === 0 || step16 === 2 || step16 === 5 || step16 === 8 || step16 === 11 || step16 === 14;

    if (playLead) {
      const melodyFreq = midiToFreq(chordRootMidi + arpPattern[step16]);
      const env = Math.exp(-stepTime * (style === 'afrobeats' ? 14 : 10));
      const tone =
        (Math.sin(2 * Math.PI * melodyFreq * t) + 0.35 * Math.sin(2 * Math.PI * melodyFreq * 2 * t)) * env * 0.22;
      const pan = 0.5 + 0.25 * Math.sin(stepIndex * 0.9);
      leadL = tone * pan;
      leadR = tone * (1 - pan);
    }

    // Drum Percussion (Kick + Shaker/Hi-hat)
    let drums = 0;
    const isKick =
      style === 'electronic' || style === 'pop'
        ? step16 % 4 === 0
        : style === 'hiphop'
          ? step16 === 0 || step16 === 7 || step16 === 10
          : step16 === 0 || step16 === 4 || step16 === 8 || step16 === 12;

    if (isKick) {
      const kickPitch = 48 + 115 * Math.exp(-stepTime * 38);
      drums += Math.sin(2 * Math.PI * kickPitch * stepTime) * Math.exp(-stepTime * 14) * 0.42;
    }

    const isHat = step16 % 2 === 1 || (style === 'afrobeats' && step16 % 3 === 0);
    if (isHat) {
      const noise = hashStep(i * 0.17 + stepIndex) * 2 - 1;
      drums += noise * Math.exp(-stepTime * 48) * 0.09;
    }

    if (step16 === 4 || step16 === 12) {
      const snareNoise = hashStep(i * 0.31 + barIndex) * 2 - 1;
      drums += snareNoise * Math.exp(-stepTime * 22) * 0.16;
    }

    // Smooth global fade-in & fade-out (0.6s)
    const fadeIn = Math.min(1, t / 0.6);
    const fadeOut = Math.min(1, (clampedDuration - t) / 1.2);
    const masterGain = fadeIn * fadeOut;

    const sampleL = softClip((padL + bass + leadL + drums) * masterGain);
    const sampleR = softClip((padR + bass + leadR + drums) * masterGain);

    const offset = 44 + i * 4;
    buffer.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(sampleL * 32767))), offset);
    buffer.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(sampleR * 32767))), offset + 2);
  }

  if (wavCache.size > 40) {
    const firstKey = wavCache.keys().next().value;
    if (firstKey) wavCache.delete(firstKey);
  }
  wavCache.set(slug, buffer);
  return buffer;
}
