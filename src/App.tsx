/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { setMusicMood, startMusic, stopMusic } from './audio';
import { getCurrentQuestTarget } from './game/worlds';
import type { DailyLevelRef, QuestLevelRef } from './state/gameStore';
import { loadSave } from './state/save';
import { SettingsProvider } from './state/settingsStore';
import type { WorldId } from './theme';
import { WorldBackdrop } from './ui/components';
import { DailyScreen } from './ui/screens/DailyScreen';
import { GameScreen } from './ui/screens/GameScreen';
import { HomeScreen } from './ui/screens/HomeScreen';
import { LearnScreen } from './ui/screens/LearnScreen';
import { QuestScreen } from './ui/screens/QuestScreen';
import { SelfTestScreen } from './ui/screens/SelfTestScreen';
import { SoundLabScreen } from './ui/screens/SoundLabScreen';
import { TutorialScreen } from './ui/screens/TutorialScreen';

type Screen = 'tutorial' | 'home' | 'quest' | 'daily' | 'learn' | 'game';

const SCREEN_RANK: Record<Screen, number> = {
  tutorial: 0,
  home: 1,
  quest: 2,
  daily: 2,
  learn: 2,
  game: 3,
};

function isSelfTestMode(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('selftest') === '1';
}

function isSoundLabMode(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('soundlab') === '1';
}

const SCREEN_VARIANTS = {
  enter: ({
    direction,
    reduced,
  }: {
    direction: number;
    reduced: boolean;
  }) => ({
    opacity: 0,
    x: reduced ? 0 : direction * 28,
  }),
  center: {
    opacity: 1,
    x: 0,
  },
  exit: ({
    direction,
    reduced,
  }: {
    direction: number;
    reduced: boolean;
  }) => ({
    opacity: 0,
    x: reduced ? 0 : direction * -28,
  }),
};

function AppContent({
  screen,
  onNavigate,
}: {
  screen: Screen;
  onNavigate: (next: Screen) => void;
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const prevScreenRef = useRef<Screen>(screen);
  const [direction, setDirection] = useState(1);
  const [questInitialWorld, setQuestInitialWorld] = useState<number | null>(
    null
  );
  const [gameOrigin, setGameOrigin] = useState<'quest' | 'daily'>('quest');
  const [activeQuestLevel, setActiveQuestLevel] =
    useState<QuestLevelRef | null>(null);
  const [activeDailyLevel, setActiveDailyLevel] =
    useState<DailyLevelRef | null>(null);
  const [tutorialOrigin, setTutorialOrigin] = useState<'first-run' | 'learn'>(
    'first-run'
  );
  const [tutorialInitialLesson, setTutorialInitialLesson] = useState(0);
  const [backdrop, setBackdrop] = useState<{
    world: WorldId;
    accentColor?: string;
  }>({ world: 'valley' });

  const navigateTo = useCallback(
    (next: Screen) => {
      const prevRank = SCREEN_RANK[prevScreenRef.current];
      const nextRank = SCREEN_RANK[next];
      setDirection(nextRank >= prevRank ? 1 : -1);
      prevScreenRef.current = next;
      if (
        next === 'home' ||
        next === 'daily' ||
        next === 'learn' ||
        next === 'tutorial'
      ) {
        setBackdrop({ world: 'valley' });
      }
      onNavigate(next);
    },
    [onNavigate]
  );

  const handleWorldChange = useCallback(
    (world: WorldId, accentColor?: string) => {
      setBackdrop({ world, accentColor });
    },
    []
  );

  const handleOpenQuestFromHome = useCallback(() => {
    const target = getCurrentQuestTarget(loadSave().quest);
    setQuestInitialWorld(target.worldIndex);
    navigateTo('quest');
  }, [navigateTo]);

  const handleOpenDailyFromHome = useCallback(() => {
    navigateTo('daily');
  }, [navigateTo]);

  const handleOpenLearnFromHome = useCallback(() => {
    navigateTo('learn');
  }, [navigateTo]);

  const handleStartLearnLesson = useCallback(
    (lessonIndex: number) => {
      setTutorialOrigin('learn');
      setTutorialInitialLesson(lessonIndex);
      navigateTo('tutorial');
    },
    [navigateTo]
  );

  const handleSelectQuestLevel = useCallback(
    (worldIndex: number, levelNumber: number) => {
      setQuestInitialWorld(worldIndex);
      setGameOrigin('quest');
      setActiveDailyLevel(null);
      setActiveQuestLevel({ worldIndex, levelNumber });
      navigateTo('game');
    },
    [navigateTo]
  );

  const handlePlayDaily = useCallback(
    (dateKey: number, isPractice: boolean) => {
      setGameOrigin('daily');
      setActiveQuestLevel(null);
      setActiveDailyLevel({ dateKey, isPractice });
      navigateTo('game');
    },
    [navigateTo]
  );

  const isMenuBackdropScreen =
    screen === 'home' ||
    screen === 'daily' ||
    screen === 'learn' ||
    screen === 'tutorial';
  const activeWorld: WorldId = isMenuBackdropScreen ? 'valley' : backdrop.world;
  const activeAccent: string | undefined = isMenuBackdropScreen
    ? undefined
    : backdrop.accentColor;

  return (
    <div className="md-bg-gradient relative flex min-h-dvh w-full justify-center overflow-x-hidden text-[var(--md-text)]">
      <WorldBackdrop world={activeWorld} accentColor={activeAccent} />

      <div className="relative z-10 grid min-h-dvh w-full max-w-[480px] [&>*]:col-start-1 [&>*]:row-start-1">
        <AnimatePresence
          initial={false}
          custom={{ direction, reduced: prefersReducedMotion }}
        >
          <motion.div
            key={screen}
            custom={{ direction, reduced: prefersReducedMotion }}
            variants={SCREEN_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{
              duration: 0.2,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="flex min-h-dvh w-full flex-col"
          >
            {screen === 'tutorial' ? (
              <TutorialScreen
                mode={tutorialOrigin}
                initialLessonIndex={tutorialInitialLesson}
                onFinish={() =>
                  navigateTo(tutorialOrigin === 'first-run' ? 'home' : 'learn')
                }
              />
            ) : screen === 'home' ? (
              <HomeScreen
                onPlay={handleOpenQuestFromHome}
                onDaily={handleOpenDailyFromHome}
                onLearn={handleOpenLearnFromHome}
              />
            ) : screen === 'daily' ? (
              <DailyScreen
                onBackHome={() => navigateTo('home')}
                onPlayDaily={handlePlayDaily}
              />
            ) : screen === 'learn' ? (
              <LearnScreen
                onBackHome={() => navigateTo('home')}
                onStartLesson={handleStartLearnLesson}
              />
            ) : screen === 'quest' ? (
              <QuestScreen
                initialWorldIndex={questInitialWorld}
                onBackHome={() => navigateTo('home')}
                onSelectLevel={handleSelectQuestLevel}
                onWorldChange={handleWorldChange}
              />
            ) : (
              <GameScreen
                questTarget={gameOrigin === 'quest' ? activeQuestLevel : null}
                dailyTarget={gameOrigin === 'daily' ? activeDailyLevel : null}
                onBack={() =>
                  navigateTo(gameOrigin === 'daily' ? 'daily' : 'quest')
                }
                onHome={() => navigateTo('home')}
                onWorldChange={handleWorldChange}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function App() {
  const selfTest = isSelfTestMode();
  const soundLab = isSoundLabMode();
  const [screen, setScreen] = useState<Screen>(() => {
    if (selfTest || soundLab) return 'home';
    return loadSave().learn.tutorialCompleted ? 'home' : 'tutorial';
  });

  useEffect(() => {
    if (selfTest || soundLab) return;
    startMusic('menu');
    return () => {
      stopMusic();
    };
  }, [selfTest, soundLab]);

  useEffect(() => {
    if (selfTest || soundLab) return;
    setMusicMood(screen === 'game' ? 'game' : 'menu');
  }, [screen, selfTest, soundLab]);

  if (selfTest) {
    return (
      <SettingsProvider syncAudio={false}>
        <SelfTestScreen />
      </SettingsProvider>
    );
  }

  if (soundLab) {
    return (
      <SettingsProvider syncAudio={false}>
        <SoundLabScreen />
      </SettingsProvider>
    );
  }

  return (
    <SettingsProvider>
      <AppContent screen={screen} onNavigate={setScreen} />
    </SettingsProvider>
  );
}
