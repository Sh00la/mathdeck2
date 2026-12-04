import { useEffect, useRef, useState } from 'react';
import { ShieldCheck, Sparkles, Tv } from 'lucide-react';
import { playSfx } from '../../audio';
import type { ShopProductConfig } from '../../config/economy';
import {
  setDemoAdPresenter,
  type DemoAdRequest,
} from '../../services/ads';
import { setDemoPurchasePresenter as registerPurchasePresenter } from '../../services/purchases';
import { Button } from './Button';
import { Modal } from './Modal';
import { Panel } from './Panel';

interface PendingPurchase {
  product: ShopProductConfig;
  resolve: (confirmed: boolean) => void;
}

interface PendingAd {
  request: DemoAdRequest;
  resolve: (completed: boolean) => void;
}

export function EconomyOverlayHost() {
  const [pendingPurchase, setPendingPurchase] =
    useState<PendingPurchase | null>(null);
  const [pendingAd, setPendingAd] = useState<PendingAd | null>(null);
  const [countdown, setCountdown] = useState(3);

  const pendingPurchaseRef = useRef<PendingPurchase | null>(null);
  const pendingAdRef = useRef<PendingAd | null>(null);

  pendingPurchaseRef.current = pendingPurchase;
  pendingAdRef.current = pendingAd;

  useEffect(() => {
    registerPurchasePresenter((product) => {
      return new Promise<boolean>((resolve) => {
        if (pendingPurchaseRef.current) {
          pendingPurchaseRef.current.resolve(false);
        }
        setPendingPurchase({ product, resolve });
      });
    });

    setDemoAdPresenter((request) => {
      return new Promise<boolean>((resolve) => {
        if (pendingAdRef.current) {
          pendingAdRef.current.resolve(false);
        }
        setCountdown(3);
        setPendingAd({ request, resolve });
      });
    });

    return () => {
      registerPurchasePresenter(null);
      setDemoAdPresenter(null);
      if (pendingPurchaseRef.current) {
        pendingPurchaseRef.current.resolve(false);
      }
      if (pendingAdRef.current) {
        pendingAdRef.current.resolve(false);
      }
    };
  }, []);

  useEffect(() => {
    if (!pendingAd) return;
    if (countdown <= 0) {
      const target = pendingAd;
      setPendingAd(null);
      target.resolve(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setCountdown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [pendingAd, countdown]);

  const handleClosePurchase = (confirmed: boolean) => {
    if (!pendingPurchase) return;
    const target = pendingPurchase;
    setPendingPurchase(null);
    if (confirmed) {
      playSfx('coin');
    }
    target.resolve(confirmed);
  };

  const handleCancelAd = () => {
    if (!pendingAd) return;
    const target = pendingAd;
    setPendingAd(null);
    target.resolve(false);
  };

  return (
    <>
      <Modal
        open={Boolean(pendingPurchase)}
        onClose={() => handleClosePurchase(false)}
        title="Demo Purchase"
      >
        {pendingPurchase && (
          <div className="flex flex-col gap-[var(--md-space-4)]">
            <div className="flex items-start gap-[var(--md-space-3)] rounded-[var(--md-radius-md)] border border-[var(--md-gold)]/40 bg-[var(--md-gold)]/10 p-[var(--md-space-3)]">
              <ShieldCheck
                aria-hidden="true"
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--md-gold)]"
              />
              <p className="text-sm font-semibold leading-snug text-[var(--md-text)]">
                DEMO purchase: no money charged
              </p>
            </div>

            <Panel
              raised
              className="flex flex-col gap-[var(--md-space-1)] p-[var(--md-space-4)]"
            >
              <div className="flex items-baseline justify-between gap-[var(--md-space-2)]">
                <span className="font-display text-lg font-bold text-[var(--md-text)]">
                  {pendingPurchase.product.title}
                </span>
                <span className="font-display text-base font-bold tabular-nums text-[var(--md-mint)]">
                  {pendingPurchase.product.priceDisplay}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--md-text-muted)]">
                {pendingPurchase.product.subtitle}
              </p>
            </Panel>

            <div className="flex flex-col gap-[var(--md-space-2)]">
              <Button
                variant="primary"
                size="md"
                onClick={() => handleClosePurchase(true)}
                className="w-full"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Confirm Demo Purchase
              </Button>
              <Button
                variant="surface"
                size="md"
                onClick={() => handleClosePurchase(false)}
                className="w-full"
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {pendingAd && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="DEMO AD"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[var(--md-bg-top)]/96 p-[var(--md-space-4)] backdrop-blur-sm"
        >
          <Panel className="flex max-h-[90dvh] w-full max-w-[380px] flex-col items-center gap-[var(--md-space-4)] overflow-y-auto p-[var(--md-space-6)] text-center">
            <span className="rounded-[var(--md-radius-sm)] border border-[var(--md-gold)]/50 bg-[var(--md-gold)]/15 px-[var(--md-space-3)] py-[var(--md-space-1)] font-display text-xs font-bold tracking-widest uppercase text-[var(--md-gold)]">
              DEMO AD
            </span>

            <div className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-[var(--md-mint)] bg-[var(--md-surface-raised)] font-display text-3xl font-bold tabular-nums text-[var(--md-text)] shadow-[var(--md-shadow-card)]">
              {countdown}
            </div>

            <div className="flex flex-col gap-[var(--md-space-1)]">
              <div className="flex items-center justify-center gap-[var(--md-space-2)]">
                <Tv
                  aria-hidden="true"
                  className="h-4 w-4 text-[var(--md-mint)]"
                />
                <p className="font-display text-lg font-bold text-[var(--md-text)]">
                  {pendingAd.request.label}
                </p>
              </div>
              <p className="text-xs text-[var(--md-text-muted)]">
                {pendingAd.request.kind === 'rewarded'
                  ? `Reward unlocks in ${countdown}s...`
                  : `Continuing to next level in ${countdown}s...`}
              </p>
            </div>

            {pendingAd.request.kind === 'rewarded' && (
              <Button
                variant="surface"
                size="sm"
                onClick={handleCancelAd}
                className="w-full"
              >
                Cancel (no reward)
              </Button>
            )}
          </Panel>
        </div>
      )}
    </>
  );
}
