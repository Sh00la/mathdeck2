import { WORLDS, type WorldId } from '../../theme';

export interface WorldBackdropProps {
  world?: WorldId;
  accentColor?: string;
}

export function WorldBackdrop({
  world = 'valley',
  accentColor,
}: WorldBackdropProps) {
  const def = WORLDS[world];
  const resolvedAccent = accentColor ?? def.accentColor;

  return (
    <div
      aria-hidden="true"
      data-world={def.id}
      className="pointer-events-none fixed inset-0 overflow-hidden"
    >
      {/* Existing soft ambient drift blobs */}
      <div className="md-ambient-a absolute -inset-1/4" />
      <div className="md-ambient-b absolute -inset-1/4" />

      {/* World accent radial wash */}
      <div
        className="absolute inset-0 transition-opacity duration-300 motion-reduce:transition-none"
        style={{
          backgroundImage: `radial-gradient(circle at 50% 18%, ${resolvedAccent} 0%, transparent 62%)`,
          opacity: 0.09,
        }}
      />

      {/* World decorative pattern layer (soft, low-contrast inline SVG shapes) */}
      {def.pattern === 'hills' && (
        <svg
          viewBox="0 0 400 220"
          preserveAspectRatio="none"
          className="absolute inset-x-0 bottom-0 h-[42vh] w-full"
        >
          <path
            d="M0 156 Q 90 92 200 138 T 400 124 L 400 220 L 0 220 Z"
            fill={resolvedAccent}
            fillOpacity="0.06"
          />
          <path
            d="M0 174 Q 130 124 250 166 T 400 152 L 400 220 L 0 220 Z"
            fill={resolvedAccent}
            fillOpacity="0.08"
          />
          <path
            d="M0 194 Q 110 158 220 186 T 400 176 L 400 220 L 0 220 Z"
            fill={resolvedAccent}
            fillOpacity="0.10"
          />
        </svg>
      )}

      {def.pattern === 'dots' && (
        <svg className="absolute inset-0 h-full w-full">
          <defs>
            <pattern
              id="md-world-meadow-dots"
              width="56"
              height="56"
              patternUnits="userSpaceOnUse"
            >
              <circle
                cx="14"
                cy="16"
                r="2.4"
                fill={resolvedAccent}
                fillOpacity="0.12"
              />
              <circle
                cx="42"
                cy="34"
                r="3.2"
                fill={resolvedAccent}
                fillOpacity="0.09"
              />
              <circle
                cx="26"
                cy="48"
                r="1.6"
                fill="var(--md-mint)"
                fillOpacity="0.10"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#md-world-meadow-dots)" />
        </svg>
      )}

      {def.pattern === 'triangles' && (
        <svg
          viewBox="0 0 400 240"
          preserveAspectRatio="none"
          className="absolute inset-x-0 bottom-0 h-[46vh] w-full"
        >
          <polygon
            points="-20,240 85,104 190,240"
            fill={resolvedAccent}
            fillOpacity="0.07"
          />
          <polygon
            points="95,240 215,78 335,240"
            fill={resolvedAccent}
            fillOpacity="0.09"
          />
          <polygon
            points="235,240 340,114 430,240"
            fill={resolvedAccent}
            fillOpacity="0.07"
          />
          <polygon
            points="35,240 135,148 235,240"
            fill={resolvedAccent}
            fillOpacity="0.06"
          />
          <polygon
            points="170,240 278,136 385,240"
            fill={resolvedAccent}
            fillOpacity="0.06"
          />
        </svg>
      )}
    </div>
  );
}
