import { ArrowLeft } from 'lucide-react';

interface GameScreenProps {
  onBack: () => void;
}

export function GameScreen({ onBack }: GameScreenProps) {
  return (
    <div className="flex min-h-dvh w-full flex-col px-5 py-5">
      <header className="flex items-center">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-zinc-800/80 px-4 text-sm font-medium text-zinc-200 transition-colors hover:bg-zinc-700 hover:text-white active:scale-95"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
      </header>

      <main className="flex flex-1 items-center justify-center">
        <p className="text-sm text-zinc-400">Game board placeholder</p>
      </main>
    </div>
  );
}
