// Pure Web Audio API generative ambient music engine for Mathdeck
import {
  PENTATONIC_HZ,
  env,
  getMusicBusNodes,
  isAudioUnlocked,
  onAudioUnlocked,
} from './engine';

export type MusicMood = 'menu' | 'game' | 'zen';

// 8 seconds per chord (12s in zen): Cmaj7, Am7, Fmaj7, G6
const CHORD_DURATION_MS = 8000;
const ZEN_CHORD_DURATION_MS = 12000;
const CHORD_CROSSFADE_S = 2.0;
const ZEN_CHORD_CROSSFADE_S = 3.0;
const MOOD_CROSSFADE_S = 1.5;
const HEARTBEAT_INTERVAL_MS = (60 / 65) * 1000; // 65 BPM (~923.08 ms)

function getChordDurationMs(mood: MusicMood): number {
  return mood === 'zen' ? ZEN_CHORD_DURATION_MS : CHORD_DURATION_MS;
}

function getChordCrossfadeSec(mood: MusicMood): number {
  return mood === 'zen' ? ZEN_CHORD_CROSSFADE_S : CHORD_CROSSFADE_S;
}

function getPadGainForMood(mood: MusicMood): number {
  if (mood === 'zen') return 0.6;
  if (mood === 'menu') return 0.7;
  return 1.0;
}

const CHORD_PROGRESSION: readonly (readonly [number, number, number, number])[] =
  [
    [130.81, 164.81, 196.0, 246.94], // Cmaj7: C3 E3 G3 B3
    [110.0, 130.81, 164.81, 196.0], // Am7: A2 C3 E3 G3
    [87.31, 110.0, 130.81, 164.81], // Fmaj7: F2 A2 C3 E3
    [98.0, 123.47, 146.83, 164.81], // G6: G2 B2 D3 E3
  ];

const SPARKLE_NOTES = [
  PENTATONIC_HZ.C5,
  PENTATONIC_HZ.D5,
  PENTATONIC_HZ.E5,
  PENTATONIC_HZ.G5,
  PENTATONIC_HZ.A5,
] as const;

interface ChordVoiceGroup {
  gain: GainNode;
  oscillators: OscillatorNode[];
  noteGains: GainNode[];
}

interface MusicNodes {
  ctx: AudioContext;
  duckGain: GainNode;
  padMoodGain: GainNode;
  pulseMoodGain: GainNode;
  padLPF: BiquadFilterNode;
  lfo: OscillatorNode;
  lfoDepth: GainNode;
}

let desiredEnabled = false;
let currentMood: MusicMood = 'menu';
let isRunning = false;
let chordIndex = 0;

let nodes: MusicNodes | null = null;
let activeChordGroup: ChordVoiceGroup | null = null;

let chordTimerId: number | null = null;
let sparkleTimerId: number | null = null;
let heartbeatTimerId: number | null = null;
let cleanupTimers: number[] = [];

let unlockUnsub: (() => void) | null = null;
let visibilityAttached = false;

function clearTimers(): void {
  if (chordTimerId !== null) {
    window.clearTimeout(chordTimerId);
    chordTimerId = null;
  }
  if (sparkleTimerId !== null) {
    window.clearTimeout(sparkleTimerId);
    sparkleTimerId = null;
  }
  if (heartbeatTimerId !== null) {
    window.clearTimeout(heartbeatTimerId);
    heartbeatTimerId = null;
  }
  for (const id of cleanupTimers) {
    window.clearTimeout(id);
  }
  cleanupTimers = [];
}

function disposeChordGroup(group: ChordVoiceGroup): void {
  for (const osc of group.oscillators) {
    try {
      osc.stop();
    } catch {
      // Already stopped
    }
    try {
      osc.disconnect();
    } catch {
      // Already disconnected
    }
  }
  for (const g of group.noteGains) {
    try {
      g.disconnect();
    } catch {
      // Already disconnected
    }
  }
  try {
    group.gain.disconnect();
  } catch {
    // Already disconnected
  }
}

function createMusicNodes(): MusicNodes | null {
  if (nodes) return nodes;
  const busInfo = getMusicBusNodes();
  if (!busInfo) return null;

  const { ctx, musicBus } = busInfo;

  const duckGain = ctx.createGain();
  duckGain.gain.value = 1.0;
  duckGain.connect(musicBus);

  const padMoodGain = ctx.createGain();
  padMoodGain.gain.value = getPadGainForMood(currentMood);
  padMoodGain.connect(duckGain);

  const pulseMoodGain = ctx.createGain();
  pulseMoodGain.gain.value = currentMood === 'game' ? 1.0 : 0.0;
  pulseMoodGain.connect(duckGain);

  // Pad filter at 900 Hz (720 Hz in zen) modulated +/- 300 Hz by a 0.07 Hz sine LFO
  const padLPF = ctx.createBiquadFilter();
  padLPF.type = 'lowpass';
  padLPF.frequency.value = currentMood === 'zen' ? 720 : 900;
  padLPF.Q.value = 0.7;
  padLPF.connect(padMoodGain);

  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = 0.07;

  const lfoDepth = ctx.createGain();
  lfoDepth.gain.value = 300;
  lfo.connect(lfoDepth);
  lfoDepth.connect(padLPF.frequency);
  lfo.start(ctx.currentTime);

  nodes = {
    ctx,
    duckGain,
    padMoodGain,
    pulseMoodGain,
    padLPF,
    lfo,
    lfoDepth,
  };
  return nodes;
}

function teardownMusicNodes(): void {
  clearTimers();
  if (activeChordGroup) {
    disposeChordGroup(activeChordGroup);
    activeChordGroup = null;
  }
  if (!nodes) return;

  try {
    nodes.lfo.stop();
  } catch {
    // Ignore
  }
  try {
    nodes.lfo.disconnect();
    nodes.lfoDepth.disconnect();
    nodes.padLPF.disconnect();
    nodes.padMoodGain.disconnect();
    nodes.pulseMoodGain.disconnect();
    nodes.duckGain.disconnect();
  } catch {
    // Ignore
  }
  nodes = null;
  isRunning = false;
}

function spawnChord(fadeInSec: number): void {
  if (!nodes || !isRunning) return;
  const { ctx, padLPF } = nodes;
  const t0 = ctx.currentTime + 0.02;

  const chord = CHORD_PROGRESSION[chordIndex % CHORD_PROGRESSION.length];
  chordIndex = (chordIndex + 1) % CHORD_PROGRESSION.length;

  const chordGain = ctx.createGain();
  chordGain.gain.setValueAtTime(0.0001, t0);
  chordGain.gain.linearRampToValueAtTime(1.0, t0 + fadeInSec);
  chordGain.connect(padLPF);

  const oscillators: OscillatorNode[] = [];
  const noteGains: GainNode[] = [];

  for (const freq of chord) {
    const noteGain = ctx.createGain();
    noteGain.gain.value = 0.055;
    noteGain.connect(chordGain);
    noteGains.push(noteGain);

    for (const detuneCents of [-4, 4]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      osc.detune.setValueAtTime(detuneCents, t0);
      osc.connect(noteGain);
      osc.start(t0);
      oscillators.push(osc);
    }
  }

  const prevGroup = activeChordGroup;
  activeChordGroup = { gain: chordGain, oscillators, noteGains };

  if (prevGroup) {
    const crossfadeSec = getChordCrossfadeSec(currentMood);
    prevGroup.gain.gain.cancelScheduledValues(t0);
    prevGroup.gain.gain.setValueAtTime(
      Math.max(0.0001, prevGroup.gain.gain.value),
      t0
    );
    prevGroup.gain.gain.linearRampToValueAtTime(0.0001, t0 + crossfadeSec);

    const stopAt = t0 + crossfadeSec + 0.08;
    for (const osc of prevGroup.oscillators) {
      try {
        osc.stop(stopAt);
      } catch {
        // Ignore
      }
    }
    const timerId = window.setTimeout(() => {
      disposeChordGroup(prevGroup);
    }, (crossfadeSec + 0.25) * 1000);
    cleanupTimers.push(timerId);
  }
}

function scheduleNextChord(): void {
  if (!isRunning) return;
  chordTimerId = window.setTimeout(() => {
    if (!isRunning) return;
    spawnChord(getChordCrossfadeSec(currentMood));
    scheduleNextChord();
  }, getChordDurationMs(currentMood));
}

function playSparklePluck(): void {
  if (!nodes || !isRunning) return;
  const { ctx, padMoodGain } = nodes;
  const t0 = ctx.currentTime + 0.01;
  const freq =
    SPARKLE_NOTES[Math.floor(Math.random() * SPARKLE_NOTES.length)];

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, t0);

  const gainNode = ctx.createGain();
  const isZen = currentMood === 'zen';
  const endTime = env(
    gainNode,
    0.008,
    isZen ? 2.2 : 1.8,
    isZen ? 0.032 : 0.05,
    t0
  );

  let panner: StereoPannerNode | null = null;
  if (typeof ctx.createStereoPanner === 'function') {
    panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.random() * 1.6 - 0.8, t0);
    osc.connect(gainNode);
    gainNode.connect(panner);
    panner.connect(padMoodGain);
  } else {
    osc.connect(gainNode);
    gainNode.connect(padMoodGain);
  }

  osc.onended = () => {
    try {
      osc.disconnect();
      gainNode.disconnect();
      panner?.disconnect();
    } catch {
      // Ignore
    }
  };

  osc.start(t0);
  osc.stop(endTime + 0.03);
}

function scheduleNextSparkle(): void {
  if (!isRunning) return;
  // Game: 2.0-4.5s; Menu: 2.5-6.0s; Zen: 5.5-10.5s (fewer, gentler)
  const delayMs =
    currentMood === 'game'
      ? 2000 + Math.random() * 2500
      : currentMood === 'zen'
        ? 5500 + Math.random() * 5000
        : 2500 + Math.random() * 3500;

  sparkleTimerId = window.setTimeout(() => {
    if (!isRunning) return;
    playSparklePluck();
    scheduleNextSparkle();
  }, delayMs);
}

function playHeartbeatPulse(): void {
  if (!nodes || !isRunning || currentMood !== 'game') return;
  const { ctx, pulseMoodGain } = nodes;
  const t0 = ctx.currentTime + 0.01;

  // Soft 65 BPM sine heartbeat matching current chord root (~65-130 Hz)
  const currentChordIdx =
    (chordIndex + CHORD_PROGRESSION.length - 1) % CHORD_PROGRESSION.length;
  const rootHz = CHORD_PROGRESSION[currentChordIdx][0] * 0.5;

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(Math.max(55, rootHz), t0);

  const gainNode = ctx.createGain();
  const endTime = env(gainNode, 0.018, 0.24, 0.03, t0);

  osc.connect(gainNode);
  gainNode.connect(pulseMoodGain);

  osc.onended = () => {
    try {
      osc.disconnect();
      gainNode.disconnect();
    } catch {
      // Ignore
    }
  };

  osc.start(t0);
  osc.stop(endTime + 0.02);
}

function scheduleNextHeartbeat(): void {
  if (!isRunning) return;
  heartbeatTimerId = window.setTimeout(() => {
    if (!isRunning) return;
    if (currentMood === 'game') {
      playHeartbeatPulse();
    }
    scheduleNextHeartbeat();
  }, HEARTBEAT_INTERVAL_MS);
}

function startRunningLoop(): void {
  if (isRunning) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  if (!isAudioUnlocked()) return;

  const n = createMusicNodes();
  if (!n) return;

  if (n.ctx.state === 'suspended') {
    void n.ctx.resume().catch(() => {
      // Ignore
    });
  }

  isRunning = true;
  spawnChord(1.2);
  scheduleNextChord();
  scheduleNextSparkle();
  scheduleNextHeartbeat();
}

function handleVisibilityChange(): void {
  if (typeof document === 'undefined') return;
  if (document.hidden) {
    if (isRunning) {
      teardownMusicNodes();
    }
  } else if (desiredEnabled && isAudioUnlocked()) {
    startRunningLoop();
  }
}

function attachVisibilityListener(): void {
  if (visibilityAttached || typeof document === 'undefined') return;
  visibilityAttached = true;
  document.addEventListener('visibilitychange', handleVisibilityChange);
}

export function startMusic(mood?: MusicMood): void {
  if (mood) {
    currentMood = mood;
  }
  desiredEnabled = true;
  attachVisibilityListener();

  if (isAudioUnlocked()) {
    startRunningLoop();
  } else if (!unlockUnsub) {
    unlockUnsub = onAudioUnlocked(() => {
      if (desiredEnabled) {
        startRunningLoop();
      }
    });
  }
}

export function stopMusic(): void {
  desiredEnabled = false;
  if (unlockUnsub) {
    unlockUnsub();
    unlockUnsub = null;
  }
  teardownMusicNodes();
}

export function setMusicMood(mood: MusicMood): void {
  if (currentMood === mood) return;
  currentMood = mood;
  if (!nodes || !isRunning) return;

  const t0 = nodes.ctx.currentTime;
  const targetPad = getPadGainForMood(mood);
  const targetPulse = mood === 'game' ? 1.0 : 0.0;
  const targetCutoff = mood === 'zen' ? 720 : 900;

  nodes.padMoodGain.gain.cancelScheduledValues(t0);
  nodes.padMoodGain.gain.setValueAtTime(nodes.padMoodGain.gain.value, t0);
  nodes.padMoodGain.gain.linearRampToValueAtTime(
    targetPad,
    t0 + MOOD_CROSSFADE_S
  );

  nodes.pulseMoodGain.gain.cancelScheduledValues(t0);
  nodes.pulseMoodGain.gain.setValueAtTime(nodes.pulseMoodGain.gain.value, t0);
  nodes.pulseMoodGain.gain.linearRampToValueAtTime(
    targetPulse,
    t0 + MOOD_CROSSFADE_S
  );

  nodes.padLPF.frequency.cancelScheduledValues(t0);
  nodes.padLPF.frequency.setValueAtTime(nodes.padLPF.frequency.value, t0);
  nodes.padLPF.frequency.linearRampToValueAtTime(
    targetCutoff,
    t0 + MOOD_CROSSFADE_S
  );

  // Reschedule chord & sparkle timers immediately when switching to/from Zen
  if (chordTimerId !== null) {
    window.clearTimeout(chordTimerId);
    chordTimerId = null;
    scheduleNextChord();
  }
  if (sparkleTimerId !== null) {
    window.clearTimeout(sparkleTimerId);
    sparkleTimerId = null;
    scheduleNextSparkle();
  }
}

/**
 * Ducks the music bus by 6 dB (~0.5012 linear gain) for 1.5 s while the win fanfare plays.
 */
export function duckMusic(durationSec = 1.5, db = 6): void {
  if (!nodes || !isRunning) return;
  const { ctx, duckGain } = nodes;
  const t0 = ctx.currentTime;
  const duckRatio = Math.pow(10, -db / 20);
  const holdEnd = t0 + Math.max(0.2, durationSec - 0.35);
  const fullEnd = t0 + durationSec;

  duckGain.gain.cancelScheduledValues(t0);
  duckGain.gain.setValueAtTime(duckGain.gain.value, t0);
  duckGain.gain.linearRampToValueAtTime(duckRatio, t0 + 0.06);
  duckGain.gain.setValueAtTime(duckRatio, holdEnd);
  duckGain.gain.linearRampToValueAtTime(1.0, fullEnd);
}
