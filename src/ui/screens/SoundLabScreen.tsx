import { useEffect, useRef, useState } from 'react';
import {
  SOUND_NAMES,
  getVolumes,
  playSfx,
  resumeAudioContext,
  setVolumes,
  type SfxName,
} from '../../audio';

export function SoundLabScreen() {
  const [masterVolume, setMasterVolume] = useState(() => getVolumes().master);
  const [activeSound, setActiveSound] = useState<SfxName | null>(null);
  const [sequenceRunning, setSequenceRunning] = useState(false);
  const sequenceTimersRef = useRef<number[]>([]);

  const clearSequence = () => {
    for (const id of sequenceTimersRef.current) {
      window.clearTimeout(id);
    }
    sequenceTimersRef.current = [];
    setSequenceRunning(false);
  };

  useEffect(() => {
    return () => {
      for (const id of sequenceTimersRef.current) {
        window.clearTimeout(id);
      }
      sequenceTimersRef.current = [];
    };
  }, []);

  const handleVolumeChange = (value: number) => {
    setMasterVolume(value);
    setVolumes({ master: value });
  };

  const handlePlaySingle = (name: SfxName) => {
    resumeAudioContext();
    setActiveSound(name);
    playSfx(name);
  };

  const handlePlayAll = () => {
    resumeAudioContext();
    if (sequenceRunning) {
      clearSequence();
      setActiveSound(null);
      return;
    }

    clearSequence();
    setSequenceRunning(true);

    SOUND_NAMES.forEach((name, index) => {
      const timerId = window.setTimeout(() => {
        setActiveSound(name);
        playSfx(name);
        if (index === SOUND_NAMES.length - 1) {
          setSequenceRunning(false);
        }
      }, index * 400);
      sequenceTimersRef.current.push(timerId);
    });
  };

  return (
    <div
      onPointerDown={() => resumeAudioContext()}
      className="min-h-dvh w-full bg-[var(--md-bg-top)] px-4 py-6 text-[var(--md-text)]"
    >
      <div className="mx-auto flex w-full max-w-[640px] flex-col gap-5">
        <header className="flex flex-col gap-2 border-b border-[var(--md-hairline)] pb-4">
          <h1 className="font-display text-2xl font-bold">
            Mathdeck Sound Lab
          </h1>
          <p className="text-sm text-[var(--md-text-muted)]">
            If you hear nothing, tap once anywhere to unlock audio
          </p>
        </header>

        <section className="flex flex-col gap-4 rounded-[var(--md-radius-md)] border border-[var(--md-hairline)] bg-[var(--md-surface)] p-4">
          <label className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-sm font-semibold">
              <span>Master volume</span>
              <span className="font-mono tabular-nums text-[var(--md-gold)]">
                {masterVolume.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={masterVolume}
              onChange={(e) => handleVolumeChange(Number(e.target.value))}
              aria-label="Master volume"
              className="h-8 w-full cursor-pointer accent-[var(--md-gold)]"
            />
          </label>

          <button
            type="button"
            onClick={handlePlayAll}
            className="min-h-[52px] w-full cursor-pointer rounded-[var(--md-radius-md)] bg-[var(--md-coral)] px-5 py-3 font-display text-lg font-bold text-[var(--md-ink-on-accent)] transition-transform duration-100 active:scale-[0.98]"
          >
            {sequenceRunning ? 'Stop sequence' : 'Play all in sequence'}
          </button>
        </section>

        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {SOUND_NAMES.map((name) => {
            const isCurrent = activeSound === name;
            return (
              <li
                key={name}
                className={`flex items-center justify-between gap-3 rounded-[var(--md-radius-md)] border px-4 py-3 ${
                  isCurrent
                    ? 'border-[var(--md-gold)] bg-[var(--md-surface-raised)]'
                    : 'border-[var(--md-hairline)] bg-[var(--md-surface)]'
                }`}
              >
                <span className="font-mono text-base font-semibold text-[var(--md-text)]">
                  {name}
                </span>
                <button
                  type="button"
                  onClick={() => handlePlaySingle(name)}
                  aria-label={`Play ${name}`}
                  className="min-h-[44px] min-w-[84px] cursor-pointer rounded-[var(--md-radius-sm)] bg-[var(--md-mint)] px-4 py-2 font-display text-base font-bold text-[var(--md-ink-on-accent)] transition-transform duration-100 active:scale-[0.96]"
                >
                  Play
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
