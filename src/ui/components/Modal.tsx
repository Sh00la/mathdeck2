import { useEffect, useRef, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import { playSfx } from '../../audio';
import { Panel } from './Panel';
import { IconButton } from './IconButton';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  dismissible?: boolean;
  children: ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  dismissible = true,
  children,
}: ModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const wasOpenRef = useRef(open);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      playSfx('modalOpen');
    } else if (!open && wasOpenRef.current) {
      playSfx('modalClose');
    }
    wasOpenRef.current = open;
  }, [open]);

  useEffect(() => {
    if (!open || !dismissible) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, dismissible, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-[var(--md-space-4)] sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
        >
          <motion.div
            aria-hidden="true"
            onClick={dismissible ? onClose : undefined}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
            className="fixed inset-0 bg-[var(--md-backdrop)] backdrop-blur-xs"
          />

          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 1, y: 0 }
                : { opacity: 0, y: 48, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0, y: 0 }
                : { opacity: 0, y: 36, scale: 0.98 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 420, damping: 32, mass: 0.85 }
            }
            className="relative z-10 w-full max-w-[448px]"
          >
            <Panel className="max-h-[90dvh] overflow-y-auto p-[var(--md-space-6)]">
              <div className="mb-[var(--md-space-4)] flex items-center justify-between gap-[var(--md-space-4)]">
                <h2
                  id="modal-title"
                  className="font-display text-2xl font-bold tracking-tight text-[var(--md-text)]"
                >
                  {title}
                </h2>
                {dismissible && (
                  <IconButton
                    variant="raised"
                    aria-label="Close modal"
                    onClick={onClose}
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </IconButton>
                )}
              </div>
              {children}
            </Panel>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
