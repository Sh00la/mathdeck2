import { useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { Hand } from 'lucide-react';
import { useSettings } from '../../state/settingsStore';
import { Button } from './Button';
import { Panel } from './Panel';

export interface TutorialOverlayProps {
  lessonNumber: number;
  totalLessons: number;
  lessonTitle: string;
  caption: string;
  spotlightRect: DOMRect | null;
  showHand?: boolean;
  allowSpotlightTap?: boolean;
  showNextButton?: boolean;
  nextLabel?: string;
  skipLabel?: string;
  onNext?: () => void;
  onSkip: () => void;
}

const SPOTLIGHT_PAD = 8;

export function TutorialOverlay({
  lessonNumber,
  totalLessons,
  lessonTitle,
  caption,
  spotlightRect,
  showHand = false,
  allowSpotlightTap = true,
  showNextButton = false,
  nextLabel = 'Next',
  skipLabel = 'Skip',
  onNext,
  onSkip,
}: TutorialOverlayProps) {
  const { settings } = useSettings();
  const osReducedMotion = useReducedMotion();
  const reduceMotion = settings.reduceMotion || Boolean(osReducedMotion);

  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 390,
    height: typeof window !== 'undefined' ? window.innerHeight : 844,
  }));

  useEffect(() => {
    const update = () => {
      setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const hasRect =
    spotlightRect !== null &&
    spotlightRect.width > 0 &&
    spotlightRect.height > 0;

  const cutLeft = hasRect
    ? Math.max(4, spotlightRect.left - SPOTLIGHT_PAD)
    : 0;
  const cutTop = hasRect
    ? Math.max(4, spotlightRect.top - SPOTLIGHT_PAD)
    : 0;
  const cutRight = hasRect
    ? Math.min(viewport.width - 4, spotlightRect.right + SPOTLIGHT_PAD)
    : 0;
  const cutBottom = hasRect
    ? Math.min(viewport.height - 4, spotlightRect.bottom + SPOTLIGHT_PAD)
    : 0;
  const cutWidth = Math.max(0, cutRight - cutLeft);
  const cutHeight = Math.max(0, cutBottom - cutTop);

  // Place speech bubble below spotlight if spotlight is in top half, otherwise above
  const spotCenterY = hasRect ? (cutTop + cutBottom) / 2 : viewport.height / 2;
  const placeBelow = !hasRect || spotCenterY < viewport.height * 0.52;

  const bubbleTop = hasRect
    ? placeBelow
      ? Math.min(viewport.height - 190, cutBottom + 16)
      : undefined
    : undefined;
  const bubbleBottom =
    hasRect && !placeBelow
      ? Math.min(viewport.height - 190, viewport.height - cutTop + 16)
      : undefined;

  const handLeft = hasRect
    ? Math.min(viewport.width - 48, Math.max(12, cutRight - 14))
    : 0;
  const handTop = hasRect
    ? Math.min(viewport.height - 48, Math.max(12, cutBottom - 10))
    : 0;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-40"
    >
      {/* Visual Dimmed Backdrop with Spotlight Cutout */}
      {hasRect ? (
        <div
          aria-hidden="true"
          style={{
            left: cutLeft,
            top: cutTop,
            width: cutWidth,
            height: cutHeight,
            boxShadow: '0 0 0 9999px var(--md-backdrop)',
          }}
          className="pointer-events-none fixed rounded-[var(--md-radius-md)] border-2 border-[var(--md-gold)] transition-[left,top,width,height] duration-150 motion-reduce:transition-none"
        />
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-auto fixed inset-0 bg-[var(--md-backdrop)]"
        />
      )}

      {/* Hit-Blocking Regions Outside Spotlight (or full-screen when info-only) */}
      {hasRect && allowSpotlightTap ? (
        <>
          <div
            aria-hidden="true"
            style={{ height: cutTop }}
            className="pointer-events-auto fixed inset-x-0 top-0"
          />
          <div
            aria-hidden="true"
            style={{ top: cutBottom }}
            className="pointer-events-auto fixed inset-x-0 bottom-0"
          />
          <div
            aria-hidden="true"
            style={{
              top: cutTop,
              height: cutHeight,
              width: cutLeft,
            }}
            className="pointer-events-auto fixed left-0"
          />
          <div
            aria-hidden="true"
            style={{
              top: cutTop,
              height: cutHeight,
              left: cutRight,
            }}
            className="pointer-events-auto fixed right-0"
          />
        </>
      ) : (
        hasRect && (
          <div
            aria-hidden="true"
            className="pointer-events-auto fixed inset-0"
          />
        )
      )}

      {/* Pointing Hand Icon */}
      {hasRect && showHand && (
        <div
          aria-hidden="true"
          style={{ left: handLeft, top: handTop }}
          className={`pointer-events-none fixed z-50 flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--md-ink-on-accent)] bg-[var(--md-gold)] text-[var(--md-ink-on-accent)] shadow-[var(--md-shadow-card)] ${
            reduceMotion ? '' : 'animate-bounce'
          }`}
        >
          <Hand className="h-5 w-5 -rotate-12" />
        </div>
      )}

      {/* Always-Visible Skip Button */}
      <div className="pointer-events-auto fixed top-3 right-3 z-[60]">
        <Button
          variant="surface"
          size="sm"
          onClick={onSkip}
          className="min-h-[44px] px-[var(--md-space-3)]"
        >
          {skipLabel}
        </Button>
      </div>

      {/* Speech-Bubble Caption Panel */}
      <div
        style={
          hasRect
            ? {
                top: bubbleTop,
                bottom: bubbleBottom,
              }
            : undefined
        }
        className={`pointer-events-auto fixed inset-x-0 z-50 mx-auto w-full max-w-[448px] px-[var(--md-space-4)] ${
          hasRect ? '' : 'top-1/2 -translate-y-1/2'
        }`}
      >
        <Panel
          raised
          className="relative flex max-h-[75dvh] flex-col gap-[var(--md-space-3)] overflow-y-auto border-[var(--md-gold)] p-[var(--md-space-4)] shadow-[var(--md-shadow-panel)]"
        >
          <div className="flex items-center justify-between gap-[var(--md-space-2)]">
            <span className="font-display text-xs font-bold text-[var(--md-gold)] tabular-nums">
              Lesson {lessonNumber} of {totalLessons} · {lessonTitle}
            </span>
          </div>

          <p className="text-sm leading-relaxed font-semibold text-[var(--md-text)]">
            {caption}
          </p>

          {showNextButton && onNext && (
            <div className="flex justify-end pt-[var(--md-space-1)]">
              <Button
                variant="primary"
                size="sm"
                onClick={onNext}
                className="min-h-[44px] px-[var(--md-space-6)]"
              >
                {nextLabel}
              </Button>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
