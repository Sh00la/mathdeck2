import { Settings } from 'lucide-react';

interface HomeScreenProps {
  onPlay: () => void;
}

export function HomeScreen({ onPlay }: HomeScreenProps) {
  return (
    <div className="relative flex min-h-dvh w-full flex-col items-center justify-center px-6 py-10">
      <button
        type="button"
        aria-label="Settings"
        className="absolute top-5 right-5 flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-800/80 text-zinc-300 transition-colors hover:bg-zinc-700 hover:text-white active:scale-95"
      >
        <Settings className="h-5 w-5" />
      </button>

      <div className="flex w-full max-w-xs flex-col items-center gap-8 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-white">
          Mathdeck
        </h1>

        <button
          type="button"
          onClick={onPlay}
          className="w-full rounded-2xl bg-indigo-500 px-6 py-4 text-lg font-semibold text-white shadow-lg transition hover:bg-indigo-400 active:scale-98"
        >
          Play
        </button>
      </div>
    </div>
  );
}
