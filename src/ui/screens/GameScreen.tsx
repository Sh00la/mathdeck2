import { ArrowLeft } from 'lucide-react';
import { IconButton, Panel } from '../components';

interface GameScreenProps {
  onBack: () => void;
}

export function GameScreen({ onBack }: GameScreenProps) {
  return (
    <div className="flex min-h-dvh w-full flex-col px-[var(--md-space-4)] py-[var(--md-space-6)]">
      <header className="flex items-center justify-between gap-[var(--md-space-3)]">
        <IconButton aria-label="Back to home" onClick={onBack}>
          <ArrowLeft className="h-5 w-5" />
        </IconButton>
        <h1 className="font-display text-xl font-bold text-[var(--md-text)]">
          Mathdeck
        </h1>
        <div className="w-[44px]" aria-hidden="true" />
      </header>

      <main className="flex flex-1 items-center justify-center py-[var(--md-space-6)]">
        <Panel className="w-full p-[var(--md-space-6)] text-center">
          <p className="font-display text-lg font-semibold text-[var(--md-text)]">
            Board Coming Next
          </p>
          <p className="mt-[var(--md-space-2)] text-sm text-[var(--md-text-muted)]">
            Gameplay and levels will be built in the next stage.
          </p>
        </Panel>
      </main>
    </div>
  );
}
