export type WorldId = 'valley' | 'meadow' | 'peaks';
export type WorldPatternType = 'hills' | 'dots' | 'triangles';

export interface WorldBackdropDefinition {
  id: WorldId;
  name: string;
  accentColor: string;
  pattern: WorldPatternType;
}

export const WORLDS: Record<WorldId, WorldBackdropDefinition> = {
  valley: {
    id: 'valley',
    name: 'Valley',
    accentColor: 'var(--md-mint)',
    pattern: 'hills',
  },
  meadow: {
    id: 'meadow',
    name: 'Meadow',
    accentColor: 'var(--md-gold)',
    pattern: 'dots',
  },
  peaks: {
    id: 'peaks',
    name: 'Peaks',
    accentColor: 'var(--md-violet)',
    pattern: 'triangles',
  },
};

export const WORLD_IDS: readonly WorldId[] = ['valley', 'meadow', 'peaks'];

export function getWorldForPreset(presetId: string): WorldId {
  if (presetId === 'medium') return 'meadow';
  if (presetId === 'hard') return 'peaks';
  return 'valley';
}
