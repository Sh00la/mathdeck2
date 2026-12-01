// Persistence and state management (Stage 1 placeholder)

export const SAVE_KEY = 'mathdeck_save_v1';

export interface SaveData {
  version: 1;
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { version: 1 };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (parsed && parsed.version === 1) {
      return { version: 1 };
    }
  } catch {
    // Ignore storage read errors
  }
  return { version: 1 };
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage write errors
  }
}
