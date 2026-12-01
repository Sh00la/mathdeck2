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
    <div className="min-h-dvh w-full bg-[#111318] text-zinc-100 flex justify-center">
      <div className="w-full max-w-[480px] min-h-dvh flex flex-col">
        {screen === 'home' ? (
          <HomeScreen onPlay={() => setScreen('game')} />
        ) : (
          <GameScreen onBack={() => setScreen('home')} />
        )}
      </div>
    </div>
  );
}
