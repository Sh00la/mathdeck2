/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { HomeScreen } from './ui/screens/HomeScreen';
import { GameScreen } from './ui/screens/GameScreen';

type Screen = 'home' | 'game';

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');

  return (
    <div className="md-bg-gradient relative min-h-dvh w-full overflow-x-hidden text-[var(--md-text)] flex justify-center">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="md-ambient-a absolute -inset-1/4" />
        <div className="md-ambient-b absolute -inset-1/4" />
      </div>

      <div className="relative z-10 flex min-h-dvh w-full max-w-[480px] flex-col">
        {screen === 'home' ? (
          <HomeScreen onPlay={() => setScreen('game')} />
        ) : (
          <GameScreen onBack={() => setScreen('home')} />
        )}
      </div>
    </div>
  );
}
