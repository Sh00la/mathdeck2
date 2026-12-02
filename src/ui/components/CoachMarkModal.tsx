import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { CoachMarkMechanic } from '../../state/save';
import { useSettings } from '../../state/settingsStore';
import { Button } from './Button';
import { Card } from './Card';
import { Modal } from './Modal';
import { Panel } from './Panel';
import { TargetCard } from './TargetCard';

export interface CoachMarkModalProps {
  mechanic: CoachMarkMechanic | null;
  onDismiss: () => void;
}

const MECHANIC_COPY: Record<
  CoachMarkMechanic,
  { title: string; body: string; caption: string }
> = {
  wild: {
    title: 'Wild Cards',
    body: 'A Wild card (?) automatically takes any value from 1 to 13 that makes your sum match the Target.',
    caption: 'Wild acts as 4 here so 4 + 6 = 10',
  },
  lockedKey: {
    title: 'Locked & Key Cards',
    body: 'Locked cards cannot be selected until you clear the matching Key card on the board.',
    caption: 'Clearing the gold Key unlocks the matching Locked card',
  },
  algebra: {
    title: 'Algebra Targets',
    body: 'Solve the equation for x—your selected cards must add up to x to clear.',
    caption: 'x + 3 = 10 means x = 7 (3 + 4 = 7)',
  },
};

function WildExample({ reduceMotion }: { reduceMotion: boolean }) {
  return (
    <div className="flex flex-col items-center gap-[var(--md-space-3)]">
      <div className="flex items-center justify-center gap-[var(--md-space-2)]">
        <motion.div
          animate={reduceMotion ? undefined : { y: [0, -5, 0] }}
          transition={
            reduceMotion
              ? undefined
              : { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }
          }
          className="w-12"
        >
          <Card value={4} kind="wild" exposed selected />
        </motion.div>
        <span className="font-display text-lg font-bold text-[var(--md-text-muted)]">
          +
        </span>
        <div className="w-12">
          <Card value={6} exposed />
        </div>
        <span className="font-display text-lg font-bold text-[var(--md-text-muted)]">
          →
        </span>
        <div className="w-20">
          <TargetCard label="= 10" />
        </div>
      </div>
    </div>
  );
}

function LockedKeyExample({ reduceMotion }: { reduceMotion: boolean }) {
  const [unlockedStep, setUnlockedStep] = useState(false);

  useEffect(() => {
    if (reduceMotion) {
      setUnlockedStep(false);
      return;
    }
    const timer = window.setInterval(() => {
      setUnlockedStep((prev) => !prev);
    }, 1800);
    return () => window.clearInterval(timer);
  }, [reduceMotion]);

  return (
    <div className="flex items-center justify-center gap-[var(--md-space-4)]">
      <motion.div
        animate={reduceMotion ? undefined : { scale: unlockedStep ? 0.94 : 1.04 }}
        transition={{ duration: 0.25 }}
        className="w-12"
      >
        <Card value={5} kind="key" keyId="gold" exposed selected={!unlockedStep} />
      </motion.div>
      <span className="font-display text-lg font-bold text-[var(--md-gold)]">
        →
      </span>
      <div className="w-12">
        <Card
          value={7}
          kind={unlockedStep ? 'normal' : 'locked'}
          keyId="gold"
          justUnlocked={unlockedStep}
          exposed
        />
      </div>
    </div>
  );
}

function AlgebraExample({ reduceMotion }: { reduceMotion: boolean }) {
  return (
    <div className="flex flex-col items-center gap-[var(--md-space-3)]">
      <motion.div
        animate={reduceMotion ? undefined : { scale: [1, 1.04, 1] }}
        transition={
          reduceMotion
            ? undefined
            : { duration: 2, repeat: Infinity, ease: 'easeInOut' }
        }
        className="w-36"
      >
        <TargetCard label="x + 3 = 10" />
      </motion.div>
      <div className="flex items-center justify-center gap-[var(--md-space-2)]">
        <div className="w-11">
          <Card value={3} exposed />
        </div>
        <span className="font-display text-base font-bold text-[var(--md-text-muted)]">
          +
        </span>
        <div className="w-11">
          <Card value={4} exposed />
        </div>
        <span className="font-display text-sm font-bold tabular-nums text-[var(--md-mint)]">
          = 7
        </span>
      </div>
    </div>
  );
}

export function CoachMarkModal({ mechanic, onDismiss }: CoachMarkModalProps) {
  const { settings } = useSettings();
  const osReducedMotion = useReducedMotion();
  const reduceMotion = settings.reduceMotion || Boolean(osReducedMotion);

  const info = mechanic ? MECHANIC_COPY[mechanic] : null;

  return (
    <Modal
      open={mechanic !== null}
      onClose={onDismiss}
      title={info?.title ?? 'New Mechanic'}
    >
      {mechanic && info && (
        <div className="flex flex-col gap-[var(--md-space-4)]">
          <Panel
            raised
            className="flex flex-col items-center gap-[var(--md-space-3)] p-[var(--md-space-4)]"
          >
            {mechanic === 'wild' && <WildExample reduceMotion={reduceMotion} />}
            {mechanic === 'lockedKey' && (
              <LockedKeyExample reduceMotion={reduceMotion} />
            )}
            {mechanic === 'algebra' && (
              <AlgebraExample reduceMotion={reduceMotion} />
            )}
            <p className="text-center text-xs font-semibold text-[var(--md-text-muted)]">
              {info.caption}
            </p>
          </Panel>

          <p className="text-sm leading-relaxed text-[var(--md-text)]">
            {info.body}
          </p>

          <Button
            variant="primary"
            size="md"
            onClick={onDismiss}
            className="w-full"
          >
            Got it!
          </Button>
        </div>
      )}
    </Modal>
  );
}
