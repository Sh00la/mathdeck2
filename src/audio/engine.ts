// Pure Web Audio API procedural SFX engine for Mathdeck (zero external audio files)

export const PENTATONIC_HZ = {
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  G5: 783.99,
  A5: 880,
  C6: 1046.5,
  D6: 1174.7,
  E6: 1318.5,
  G6: 1568,
} as const;

const STREAK_NOTES = [
  PENTATONIC_HZ.C5,
  PENTATONIC_HZ.D5,
  PENTATONIC_HZ.E5,
  PENTATONIC_HZ.G5,
  PENTATONIC_HZ.A5,
  PENTATONIC_HZ.C6,
  PENTATONIC_HZ.D6,
  PENTATONIC_HZ.E6,
] as const;

export const SOUND_NAMES = [
  'select1',
  'select2',
  'select3',
  'deselect',
  'reject',
  'clear',
  'streak1',
  'streak2',
  'streak3',
  'streak4',
  'streak5',
  'streak6',
  'streak7',
  'streak8',
  'momentum',
  'draw',
  'park',
  'star1',
  'star2',
  'star3',
  'win',
  'lose',
  'coin',
  'tap',
  'modalOpen',
  'modalClose',
  'unlock',
  'hint',
  'rewind',
  'tick',
] as const;

export type SfxName = (typeof SOUND_NAMES)[number] | 'streak' | 'star';

export interface PlaySfxOptions {
  n?: number;
}

export interface VolumeSettings {
  sfx?: number;
  music?: number;
  muted?: boolean;
  master?: number;
}

interface AudioGraph {
  ctx: AudioContext;
  sfxBus: GainNode;
  musicBus: GainNode;
  masterGain: GainNode;
  compressor: DynamicsCompressorNode;
  noiseBuffer: AudioBuffer;
}

let graph: AudioGraph | null = null;
let unlockListenersAttached = false;
let audioUnlocked = false;
const unlockCallbacks = new Set<() => void>();

let sfxVolume = 1;
let musicVolume = 1;
let masterVolume = 0.8;
let isMuted = false;

const THROTTLE_MS = 30;
const lastPlayedMap = new Map<string, number>();

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function humanise(freq: number): number {
  return freq * (0.99 + Math.random() * 0.02);
}

function createNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const length = ctx.sampleRate; // 1 second of mono white noise
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    channel[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & {
    webkitAudioContext?: typeof AudioContext;
  };
  return window.AudioContext ?? win.webkitAudioContext ?? null;
}

function ensureGraph(): AudioGraph | null {
  if (graph) return graph;
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;

  const ctx = new Ctor();
  const sfxBus = ctx.createGain();
  sfxBus.gain.value = sfxVolume;

  const musicBus = ctx.createGain();
  musicBus.gain.value = musicVolume;

  const masterGain = ctx.createGain();
  masterGain.gain.value = isMuted ? 0 : masterVolume;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -18;
  compressor.ratio.value = 3;
  compressor.attack.value = 0.005;
  compressor.release.value = 0.2;

  // Light room: 0.12s feedback delay with 0.22 feedback, low-passed at 3500 Hz, mixed at 12%
  const roomDelay = ctx.createDelay(1.0);
  roomDelay.delayTime.value = 0.12;

  const roomFilter = ctx.createBiquadFilter();
  roomFilter.type = 'lowpass';
  roomFilter.frequency.value = 3500;

  const roomFeedback = ctx.createGain();
  roomFeedback.gain.value = 0.22;

  const roomMix = ctx.createGain();
  roomMix.gain.value = 0.12;

  sfxBus.connect(masterGain);
  musicBus.connect(masterGain);

  sfxBus.connect(roomDelay);
  roomDelay.connect(roomFilter);
  roomFilter.connect(roomFeedback);
  roomFeedback.connect(roomDelay);
  roomFilter.connect(roomMix);
  roomMix.connect(masterGain);

  masterGain.connect(compressor);
  compressor.connect(ctx.destination);

  graph = {
    ctx,
    sfxBus,
    musicBus,
    masterGain,
    compressor,
    noiseBuffer: createNoiseBuffer(ctx),
  };

  return graph;
}

function unlockAudio(): void {
  const g = ensureGraph();
  if (!g) return;
  if (g.ctx.state === 'suspended') {
    void g.ctx.resume().catch(() => {
      // Ignore resume rejection if browser requires a fresher gesture
    });
  }
}

function notifyUnlockCallbacks(): void {
  for (const cb of unlockCallbacks) {
    try {
      cb();
    } catch {
      // Ignore subscriber errors
    }
  }
}

function attachUnlockListeners(): void {
  if (unlockListenersAttached || typeof window === 'undefined') return;
  unlockListenersAttached = true;

  const removeListeners = () => {
    window.removeEventListener('pointerdown', handleFirstGesture, true);
    window.removeEventListener('touchstart', handleFirstGesture, true);
    window.removeEventListener('keydown', handleFirstGesture, true);
  };

  const handleFirstGesture = (event: Event) => {
    if (event.isTrusted === false) return;
    const wasUnlocked = audioUnlocked;
    audioUnlocked = true;
    const g = ensureGraph();
    if (!g) return;
    if (!wasUnlocked) {
      notifyUnlockCallbacks();
    }
    if (g.ctx.state === 'running') {
      removeListeners();
      return;
    }
    void g.ctx
      .resume()
      .then(() => {
        if (g.ctx.state === 'running') {
          removeListeners();
        }
      })
      .catch(() => {
        // Keep listener active for next gesture if blocked
      });
  };

  window.addEventListener('pointerdown', handleFirstGesture, {
    capture: true,
    passive: true,
  });
  window.addEventListener('touchstart', handleFirstGesture, {
    capture: true,
    passive: true,
  });
  window.addEventListener('keydown', handleFirstGesture, {
    capture: true,
    passive: true,
  });
}

attachUnlockListeners();

export function resumeAudioContext(): void {
  const wasUnlocked = audioUnlocked;
  audioUnlocked = true;
  attachUnlockListeners();
  unlockAudio();
  if (!wasUnlocked) {
    notifyUnlockCallbacks();
  }
}

export function isAudioUnlocked(): boolean {
  return audioUnlocked;
}

export function onAudioUnlocked(callback: () => void): () => void {
  unlockCallbacks.add(callback);
  return () => {
    unlockCallbacks.delete(callback);
  };
}

export function getMusicBusNodes(): {
  ctx: AudioContext;
  musicBus: GainNode;
} | null {
  if (!audioUnlocked) return null;
  const g = ensureGraph();
  if (!g) return null;
  return { ctx: g.ctx, musicBus: g.musicBus };
}

export function setVolumes(settings: VolumeSettings): void {
  if (settings.sfx !== undefined) {
    sfxVolume = clamp01(settings.sfx);
  }
  if (settings.music !== undefined) {
    musicVolume = clamp01(settings.music);
  }
  if (settings.muted !== undefined) {
    isMuted = Boolean(settings.muted);
  }
  if (settings.master !== undefined) {
    masterVolume = clamp01(settings.master);
  }

  if (!graph) return;
  const now = graph.ctx.currentTime;
  graph.sfxBus.gain.setValueAtTime(sfxVolume, now);
  graph.musicBus.gain.setValueAtTime(musicVolume, now);
  graph.masterGain.gain.setValueAtTime(isMuted ? 0 : masterVolume, now);
}

export function getVolumes(): Required<VolumeSettings> {
  return {
    sfx: sfxVolume,
    music: musicVolume,
    muted: isMuted,
    master: masterVolume,
  };
}

/**
 * Envelope helper: 5 ms linear attack (default) and exponential decay to 0.0001.
 * Returns the end time when the sound has decayed.
 */
export function env(
  gain: GainNode,
  attack = 0.005,
  decay = 0.1,
  peak = 1,
  startTime?: number
): number {
  const t0 = startTime ?? gain.context.currentTime;
  const safeAttack = Math.max(0.001, attack);
  const safeDecay = Math.max(0.005, decay);
  const safePeak = Math.max(0.0002, peak);
  const endTime = t0 + safeAttack + safeDecay;

  gain.gain.cancelScheduledValues(t0);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(safePeak, t0 + safeAttack);
  gain.gain.exponentialRampToValueAtTime(0.0001, endTime);
  return endTime;
}

function disconnectAfterStop(
  source: AudioScheduledSourceNode,
  nodes: AudioNode[]
): void {
  source.onended = () => {
    for (const node of nodes) {
      try {
        node.disconnect();
      } catch {
        // Ignore already-disconnected nodes
      }
    }
  };
}

function playTone(
  g: AudioGraph,
  opts: {
    type: OscillatorType;
    freq: number;
    endFreq?: number;
    startTime: number;
    attack?: number;
    decay: number;
    gain: number;
    destination?: AudioNode;
    slideMs?: number;
  }
): void {
  const osc = g.ctx.createOscillator();
  const gainNode = g.ctx.createGain();
  osc.type = opts.type;

  const f0 = humanise(opts.freq);
  osc.frequency.setValueAtTime(f0, opts.startTime);
  if (opts.endFreq !== undefined) {
    const slideDuration =
      opts.slideMs !== undefined ? opts.slideMs / 1000 : opts.decay;
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, humanise(opts.endFreq)),
      opts.startTime + Math.max(0.005, slideDuration)
    );
  }

  const attack = opts.attack ?? 0.005;
  const endTime = env(gainNode, attack, opts.decay, opts.gain, opts.startTime);

  osc.connect(gainNode);
  gainNode.connect(opts.destination ?? g.sfxBus);

  disconnectAfterStop(osc, [osc, gainNode]);
  osc.start(opts.startTime);
  osc.stop(endTime + 0.02);
}

function playFilteredNoise(
  g: AudioGraph,
  opts: {
    filterType: BiquadFilterType;
    freq: number;
    endFreq?: number;
    q?: number;
    startTime: number;
    attack?: number;
    decay: number;
    gain: number;
    destination?: AudioNode;
  }
): void {
  const src = g.ctx.createBufferSource();
  src.buffer = g.noiseBuffer;
  src.loop = true;

  const filter = g.ctx.createBiquadFilter();
  filter.type = opts.filterType;
  filter.Q.value = opts.q ?? 1.2;

  const f0 = humanise(opts.freq);
  filter.frequency.setValueAtTime(f0, opts.startTime);
  if (opts.endFreq !== undefined) {
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(40, humanise(opts.endFreq)),
      opts.startTime + Math.max(0.005, opts.decay)
    );
  }

  const gainNode = g.ctx.createGain();
  const attack = opts.attack ?? 0.005;
  const endTime = env(gainNode, attack, opts.decay, opts.gain, opts.startTime);

  src.connect(filter);
  filter.connect(gainNode);
  gainNode.connect(opts.destination ?? g.sfxBus);

  disconnectAfterStop(src, [src, filter, gainNode]);
  src.start(opts.startTime);
  src.stop(endTime + 0.02);
}

function playStreakBell(
  g: AudioGraph,
  index1Based: number,
  startTime: number
): void {
  const idx = Math.max(1, Math.min(8, Math.round(index1Based))) - 1;
  const freq = STREAK_NOTES[idx];
  const baseGain = 0.22;

  // Fundamental sine + sine at 2.76x frequency at 15% gain, 600 ms decay
  playTone(g, {
    type: 'sine',
    freq,
    startTime,
    decay: 0.6,
    gain: baseGain,
  });
  playTone(g, {
    type: 'sine',
    freq: freq * 2.76,
    startTime,
    decay: 0.6,
    gain: baseGain * 0.15,
  });
}

function playStarBell(
  g: AudioGraph,
  index1Based: number,
  startTime: number
): void {
  const idx = Math.max(1, Math.min(3, Math.round(index1Based)));
  const freqs = [PENTATONIC_HZ.C6, PENTATONIC_HZ.E6, PENTATONIC_HZ.G6];
  const gains = [0.2, 0.24, 0.28];
  const freq = freqs[idx - 1];
  const gain = gains[idx - 1];

  playTone(g, {
    type: 'sine',
    freq,
    startTime,
    decay: 0.7,
    gain,
  });
  playTone(g, {
    type: 'sine',
    freq: freq * 2,
    startTime,
    decay: 0.45,
    gain: gain * 0.18,
  });
}

export function playSfx(name: SfxName, options?: PlaySfxOptions): void {
  attachUnlockListeners();
  if (!audioUnlocked) return;

  const g = ensureGraph();
  if (!g) return;

  if (g.ctx.state === 'suspended') {
    void g.ctx.resume().catch(() => {
      // Ignore if still blocked prior to user gesture
    });
  }

  const throttleKey =
    options?.n !== undefined ? `${name}:${options.n}` : name;
  const nowMs =
    typeof performance !== 'undefined' ? performance.now() : Date.now();
  const prevMs = lastPlayedMap.get(throttleKey);
  if (prevMs !== undefined && nowMs - prevMs < THROTTLE_MS) {
    return;
  }
  lastPlayedMap.set(throttleKey, nowMs);

  const t0 = g.ctx.currentTime + 0.002;

  switch (name) {
    case 'select1':
      playTone(g, {
        type: 'sine',
        freq: PENTATONIC_HZ.E5,
        startTime: t0,
        decay: 0.09,
        gain: 0.22,
      });
      break;

    case 'select2':
      playTone(g, {
        type: 'sine',
        freq: PENTATONIC_HZ.G5,
        startTime: t0,
        decay: 0.09,
        gain: 0.22,
      });
      break;

    case 'select3':
      playTone(g, {
        type: 'sine',
        freq: PENTATONIC_HZ.C6,
        startTime: t0,
        decay: 0.09,
        gain: 0.22,
      });
      break;

    case 'deselect':
      playTone(g, {
        type: 'sine',
        freq: 523,
        endFreq: 440,
        slideMs: 60,
        startTime: t0,
        decay: 0.06,
        gain: 0.14,
      });
      break;

    case 'reject': {
      const lpf = g.ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.value = humanise(900);
      lpf.connect(g.sfxBus);

      const oscA = g.ctx.createOscillator();
      const oscB = g.ctx.createOscillator();
      const gNode = g.ctx.createGain();
      oscA.type = 'triangle';
      oscB.type = 'triangle';

      oscA.frequency.setValueAtTime(humanise(196), t0);
      oscA.frequency.exponentialRampToValueAtTime(
        humanise(196 * 0.85),
        t0 + 0.14
      );

      oscB.frequency.setValueAtTime(humanise(185), t0);
      oscB.frequency.exponentialRampToValueAtTime(
        humanise(185 * 0.85),
        t0 + 0.14
      );

      const endTime = env(gNode, 0.005, 0.14, 0.2, t0);
      oscA.connect(gNode);
      oscB.connect(gNode);
      gNode.connect(lpf);

      disconnectAfterStop(oscA, [oscA, gNode, lpf]);
      disconnectAfterStop(oscB, [oscB]);
      oscA.start(t0);
      oscB.start(t0);
      oscA.stop(endTime + 0.02);
      oscB.stop(endTime + 0.02);
      break;
    }

    case 'clear': {
      const notes = [PENTATONIC_HZ.C5, PENTATONIC_HZ.E5, PENTATONIC_HZ.G5];
      notes.forEach((freq, i) => {
        const noteStart = t0 + i * 0.055;
        playTone(g, {
          type: 'sine',
          freq,
          startTime: noteStart,
          decay: 0.32,
          gain: 0.2,
        });
        playTone(g, {
          type: 'triangle',
          freq: freq * 0.5,
          startTime: noteStart,
          decay: 0.32,
          gain: 0.2 * 0.4,
        });
      });

      playFilteredNoise(g, {
        filterType: 'highpass',
        freq: 6000,
        q: 0.8,
        startTime: t0 + 0.02,
        decay: 0.07,
        gain: 0.05,
      });
      break;
    }

    case 'streak':
      playStreakBell(g, options?.n ?? 1, t0);
      break;
    case 'streak1':
      playStreakBell(g, 1, t0);
      break;
    case 'streak2':
      playStreakBell(g, 2, t0);
      break;
    case 'streak3':
      playStreakBell(g, 3, t0);
      break;
    case 'streak4':
      playStreakBell(g, 4, t0);
      break;
    case 'streak5':
      playStreakBell(g, 5, t0);
      break;
    case 'streak6':
      playStreakBell(g, 6, t0);
      break;
    case 'streak7':
      playStreakBell(g, 7, t0);
      break;
    case 'streak8':
      playStreakBell(g, 8, t0);
      break;

    case 'momentum':
      playTone(g, {
        type: 'triangle',
        freq: 523,
        endFreq: 1046,
        slideMs: 260,
        startTime: t0,
        decay: 0.26,
        gain: 0.2,
      });
      playStreakBell(g, 8, t0 + 0.26);
      break;

    case 'draw':
      playFilteredNoise(g, {
        filterType: 'bandpass',
        freq: 800,
        endFreq: 2400,
        q: 1.6,
        startTime: t0,
        decay: 0.12,
        gain: 0.12,
      });
      playTone(g, {
        type: 'sine',
        freq: 330,
        startTime: t0,
        decay: 0.04,
        gain: 0.12,
      });
      break;

    case 'park':
      playTone(g, {
        type: 'sine',
        freq: 330,
        startTime: t0,
        decay: 0.04,
        gain: 0.18,
      });
      playFilteredNoise(g, {
        filterType: 'bandpass',
        freq: 1800,
        q: 1.5,
        startTime: t0,
        decay: 0.015,
        gain: 0.18,
      });
      break;

    case 'star':
      playStarBell(g, options?.n ?? 1, t0);
      break;
    case 'star1':
      playStarBell(g, 1, t0);
      break;
    case 'star2':
      playStarBell(g, 2, t0);
      break;
    case 'star3':
      playStarBell(g, 3, t0);
      break;

    case 'win': {
      const arp = [
        PENTATONIC_HZ.C5,
        PENTATONIC_HZ.E5,
        PENTATONIC_HZ.G5,
        PENTATONIC_HZ.C6,
        PENTATONIC_HZ.E6,
      ];
      arp.forEach((freq, i) => {
        playTone(g, {
          type: 'sine',
          freq,
          startTime: t0 + i * 0.11,
          decay: 0.34,
          gain: 0.2,
        });
      });

      const chordStart = t0 + arp.length * 0.11;
      const chord = [PENTATONIC_HZ.C5, PENTATONIC_HZ.G5, PENTATONIC_HZ.E6];
      chord.forEach((freq) => {
        playTone(g, {
          type: 'sine',
          freq,
          startTime: chordStart,
          attack: 0.03,
          decay: 1.37,
          gain: 0.11,
        });
      });
      break;
    }

    case 'lose':
      playTone(g, {
        type: 'sine',
        freq: 392, // G4
        startTime: t0,
        attack: 0.01,
        decay: 0.44,
        gain: 0.16,
      });
      playTone(g, {
        type: 'sine',
        freq: 329.63, // E4
        startTime: t0 + 0.45,
        attack: 0.01,
        decay: 0.44,
        gain: 0.16,
      });
      break;

    case 'coin':
      playTone(g, {
        type: 'sine',
        freq: 1975,
        startTime: t0,
        decay: 0.12,
        gain: 0.18,
      });
      playTone(g, {
        type: 'sine',
        freq: 2637,
        startTime: t0 + 0.07,
        decay: 0.12,
        gain: 0.18,
      });
      break;

    case 'tap':
      playTone(g, {
        type: 'triangle',
        freq: 600,
        startTime: t0,
        decay: 0.03,
        gain: 0.1,
      });
      break;

    case 'modalOpen':
      playFilteredNoise(g, {
        filterType: 'bandpass',
        freq: 400,
        endFreq: 1600,
        q: 1.4,
        startTime: t0,
        decay: 0.18,
        gain: 0.14,
      });
      break;

    case 'modalClose':
      playFilteredNoise(g, {
        filterType: 'bandpass',
        freq: 1600,
        endFreq: 400,
        q: 1.4,
        startTime: t0,
        decay: 0.18,
        gain: 0.14,
      });
      break;

    case 'unlock':
      playFilteredNoise(g, {
        filterType: 'bandpass',
        freq: 3000,
        q: 2.0,
        startTime: t0,
        decay: 0.05,
        gain: 0.18,
      });
      playTone(g, {
        type: 'sine',
        freq: 880,
        endFreq: 330,
        slideMs: 200,
        startTime: t0 + 0.04,
        decay: 0.2,
        gain: 0.2,
      });
      break;

    case 'hint':
      playTone(g, {
        type: 'sine',
        freq: PENTATONIC_HZ.A5,
        startTime: t0,
        decay: 0.24,
        gain: 0.18,
      });
      playTone(g, {
        type: 'sine',
        freq: PENTATONIC_HZ.E6,
        startTime: t0 + 0.12,
        decay: 0.28,
        gain: 0.18,
      });
      break;

    case 'rewind':
      playFilteredNoise(g, {
        filterType: 'bandpass',
        freq: 2400,
        endFreq: 600,
        q: 1.5,
        startTime: t0,
        decay: 0.25,
        gain: 0.14,
      });
      playTone(g, {
        type: 'sine',
        freq: 880,
        endFreq: 440,
        slideMs: 250,
        startTime: t0,
        decay: 0.25,
        gain: 0.16,
      });
      break;

    case 'tick':
      playTone(g, {
        type: 'triangle',
        freq: 1000,
        startTime: t0,
        decay: 0.035,
        gain: 0.08,
      });
      break;
  }
}
