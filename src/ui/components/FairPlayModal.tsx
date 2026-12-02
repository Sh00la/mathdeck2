import { HeartHandshake, ShieldCheck, Sparkles, TimerOff } from 'lucide-react';
import { Button } from './Button';
import { Modal } from './Modal';
import { Panel } from './Panel';

export interface FairPlayModalProps {
  open: boolean;
  onClose: () => void;
}

const PLEDGE_POINTS = [
  {
    title: 'No ads during a level',
    detail:
      'An ad never interrupts you mid-puzzle. Interstitials only appear gently between Quest levels (Level 8+), never in Daily, Zen, Learn, or Pair Rush.',
    icon: ShieldCheck,
    colorClass: 'text-[var(--md-mint)]',
  },
  {
    title: 'Every level is beatable without boosters',
    detail:
      'Every Quest stage, Daily board, and Zen puzzle is generated and verified by our solver with zero paid boosters required.',
    icon: Sparkles,
    colorClass: 'text-[var(--md-gold)]',
  },
  {
    title: 'No lives or energy timers',
    detail:
      'Retry as many times as you want, practise Daily boards freely, or unwind in Zen mode without waiting on refill clocks.',
    icon: TimerOff,
    colorClass: 'text-[var(--md-violet)]',
  },
  {
    title: 'Opt-in rewarded clips only',
    detail:
      'Rewarded clips only play when you choose to tap a reward button, such as earning bonus coins in the Shop or recovering out of moves.',
    icon: HeartHandshake,
    colorClass: 'text-[var(--md-coral)]',
  },
] as const;

export function FairPlayModal({ open, onClose }: FairPlayModalProps) {
  return (
    <Modal open={open} onClose={onClose} title="Fair-Play Pledge">
      <div className="flex flex-col gap-[var(--md-space-3)]">
        <p className="text-sm leading-relaxed text-[var(--md-text-muted)]">
          Mathdeck is built to respect your focus and your time. Here is our
          promise on every board:
        </p>

        <div className="flex flex-col gap-[var(--md-space-2)]">
          {PLEDGE_POINTS.map((item) => {
            const Icon = item.icon;
            return (
              <Panel
                key={item.title}
                raised
                className="flex items-start gap-[var(--md-space-3)] px-[var(--md-space-3)] py-[var(--md-space-3)]"
              >
                <Icon
                  aria-hidden="true"
                  className={`mt-0.5 h-5 w-5 shrink-0 ${item.colorClass}`}
                />
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-[var(--md-text)]">
                    {item.title}
                  </p>
                  <p className="mt-[2px] text-xs leading-relaxed text-[var(--md-text-muted)]">
                    {item.detail}
                  </p>
                </div>
              </Panel>
            );
          })}
        </div>

        <Button variant="primary" size="md" onClick={onClose} className="w-full">
          Got it
        </Button>
      </div>
    </Modal>
  );
}
