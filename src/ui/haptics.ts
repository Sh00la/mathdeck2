// Subtle vibration haptics with silent fallback on unsupported platforms

export type HapticPatternName =
  | 'select'
  | 'clear'
  | 'reject'
  | 'momentum'
  | 'win';

const HAPTIC_PATTERNS: Record<HapticPatternName, number | number[]> = {
  select: 8,
  clear: 15,
  reject: [20, 40, 20],
  momentum: [10, 30, 10, 30, 10],
  win: [30, 60, 30, 60, 60],
};

let hapticsEnabled = true;

export function setHapticsEnabled(enabled: boolean): void {
  hapticsEnabled = Boolean(enabled);
}

export function isHapticsEnabled(): boolean {
  return hapticsEnabled;
}

export function triggerHaptic(name: HapticPatternName): void {
  if (!hapticsEnabled) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  try {
    navigator.vibrate(HAPTIC_PATTERNS[name]);
  } catch {
    // Fail silently where unsupported
  }
}
