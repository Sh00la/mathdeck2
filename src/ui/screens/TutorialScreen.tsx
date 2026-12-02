import { useCallback, useEffect, useState } from 'react';
import {
  TUTORIAL_LESSONS,
  type TutorialLesson,
  type TutorialSpotlightTarget,
} from '../../game/tutorial';
import { GameProvider, useGame } from '../../state/gameStore';
import {
  markLessonCompleted,
  markTutorialCompleted,
} from '../../state/save';
import { TutorialOverlay } from '../components';
import { GameBoard } from './GameScreen';

export interface TutorialScreenProps {
  mode: 'first-run' | 'learn';
  initialLessonIndex?: number;
  onFinish: () => void;
}

function TutorialLessonPlayer({
  lesson,
  lessonIndex,
  totalLessons,
  mode,
  onAdvanceLesson,
  onSkipAll,
}: {
  lesson: TutorialLesson;
  lessonIndex: number;
  totalLessons: number;
  mode: 'first-run' | 'learn';
  onAdvanceLesson: () => void;
  onSkipAll: () => void;
}) {
  const { state } = useGame();
  const [stepIndex, setStepIndex] = useState(0);
  const [spotlightRect, setSpotlightRect] = useState<DOMRect | null>(null);

  const isLessonComplete =
    stepIndex >= lesson.steps.length || state.status === 'won';
  const activeStep = !isLessonComplete ? lesson.steps[stepIndex] : null;

  // Auto-advance action steps once the required action is performed
  useEffect(() => {
    if (!activeStep || activeStep.kind !== 'action') return;
    if (activeStep.isComplete?.(state)) {
      setStepIndex((prev) => prev + 1);
    }
  }, [activeStep, state]);

  // Persist lesson completion as soon as the lesson reaches its end
  useEffect(() => {
    if (isLessonComplete) {
      markLessonCompleted(lesson.id);
    }
  }, [isLessonComplete, lesson.id]);

  const handleRectChange = useCallback((rect: DOMRect | null) => {
    setSpotlightRect(rect);
  }, []);

  const spotlightTarget: TutorialSpotlightTarget = isLessonComplete
    ? 'none'
    : activeStep?.spotlight ?? 'none';

  const isLastLesson = lessonIndex >= totalLessons - 1;
  const nextLabel = isLessonComplete
    ? isLastLesson
      ? mode === 'first-run'
        ? 'Start Playing'
        : 'Done'
      : 'Next Lesson'
    : 'Next';

  return (
    <div className="relative flex min-h-dvh w-full flex-col">
      <GameBoard
        onBack={onSkipAll}
        tutorialMode
        spotlightTarget={spotlightTarget}
        onSpotlightRectChange={handleRectChange}
      />

      <TutorialOverlay
        lessonNumber={lesson.id}
        totalLessons={totalLessons}
        lessonTitle={lesson.title}
        caption={
          isLessonComplete
            ? lesson.completionMessage
            : activeStep?.caption ?? ''
        }
        spotlightRect={isLessonComplete ? null : spotlightRect}
        showHand={!isLessonComplete && Boolean(activeStep?.showHand)}
        allowSpotlightTap={!isLessonComplete && activeStep?.kind === 'action'}
        showNextButton={isLessonComplete || activeStep?.kind === 'info'}
        nextLabel={nextLabel}
        skipLabel={mode === 'first-run' ? 'Skip' : 'Back'}
        onNext={
          isLessonComplete
            ? onAdvanceLesson
            : () => setStepIndex((prev) => prev + 1)
        }
        onSkip={onSkipAll}
      />
    </div>
  );
}

export function TutorialScreen({
  mode,
  initialLessonIndex = 0,
  onFinish,
}: TutorialScreenProps) {
  const [lessonIndex, setLessonIndex] = useState(() =>
    Math.max(0, Math.min(TUTORIAL_LESSONS.length - 1, initialLessonIndex))
  );

  const lesson = TUTORIAL_LESSONS[lessonIndex];

  const handleSkipAll = useCallback(() => {
    if (mode === 'first-run') {
      markTutorialCompleted();
    }
    onFinish();
  }, [mode, onFinish]);

  const handleAdvanceLesson = useCallback(() => {
    markLessonCompleted(lesson.id);
    if (lessonIndex < TUTORIAL_LESSONS.length - 1) {
      setLessonIndex((prev) => prev + 1);
    } else {
      if (mode === 'first-run') {
        markTutorialCompleted();
      }
      onFinish();
    }
  }, [lesson.id, lessonIndex, mode, onFinish]);

  return (
    <GameProvider
      key={`tutorial-lesson-${lesson.id}`}
      initialGame={lesson.createInitialState()}
      tutorialMode
      skipSaveRecording
    >
      <TutorialLessonPlayer
        key={`player-${lesson.id}`}
        lesson={lesson}
        lessonIndex={lessonIndex}
        totalLessons={TUTORIAL_LESSONS.length}
        mode={mode}
        onAdvanceLesson={handleAdvanceLesson}
        onSkipAll={handleSkipAll}
      />
    </GameProvider>
  );
}
