// Persistence and state management

export const SAVE_KEY = 'mathdeck_save_v1';

export interface SaveData {
  version: 1;
  soundEnabled: boolean;
}

const DEFAULT_SAVE: SaveData = {
  version: 1,
  soundEnabled: true,
};

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (parsed && parsed.version === 1) {
      return {
        version: 1,
        soundEnabled:
          typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return { ...DEFAULT_SAVE };
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage write errors
  }
}
