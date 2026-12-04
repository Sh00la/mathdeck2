import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Check,
  Crown,
  Package,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Tv,
} from 'lucide-react';
import { playSfx } from '../../audio';
import {
  BOOSTER_PRICES,
  IS_DEMO,
  REWARDED_AD_CONFIG,
  SHOP_PRODUCTS,
  type ShopProductConfig,
  type ShopProductId,
} from '../../config/economy';
import { getUtcDateKey } from '../../game/daily';
import { getAdsService } from '../../services/ads';
import { getPurchasesService } from '../../services/purchases';
import {
  SAVE_CHANGED_EVENT,
  getShopRewardedRemainingToday,
  hasActiveAdsRemoved,
  loadSave,
  purchaseStreakFreeze,
  type SaveData,
} from '../../state/save';
import {
  Button,
  CoinIcon,
  FairPlayModal,
  IconButton,
  Panel,
} from '../components';

export interface ShopScreenProps {
  onBack: () => void;
  onOpenStats?: () => void;
}

export function ShopScreen({ onBack, onOpenStats }: ShopScreenProps) {
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [busyProductId, setBusyProductId] = useState<ShopProductId | null>(null);
  const [watchingAd, setWatchingAd] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [fairPlayOpen, setFairPlayOpen] = useState(false);

  useEffect(() => {
    const syncSave = () => setSave(loadSave());
    window.addEventListener('focus', syncSave);
    window.addEventListener(SAVE_CHANGED_EVENT, syncSave);
    return () => {
      window.removeEventListener('focus', syncSave);
      window.removeEventListener(SAVE_CHANGED_EVENT, syncSave);
    };
  }, []);

  const todayKey = getUtcDateKey();
  const rewardedLeftToday = getShopRewardedRemainingToday(save, todayKey);
  const adsRemovedActive = hasActiveAdsRemoved(save);

  const coinPacks = SHOP_PRODUCTS.filter((p) => p.section === 'coins');
  const starterPack = SHOP_PRODUCTS.find((p) => p.id === 'starter_pack')!;
  const removeAdsProduct = SHOP_PRODUCTS.find((p) => p.id === 'remove_ads')!;
  const proProduct = SHOP_PRODUCTS.find((p) => p.id === 'pro_lifetime')!;

  const isOwned = (product: ShopProductConfig): boolean => {
    if (product.id === 'starter_pack') return save.economy.starterPackPurchased;
    if (product.id === 'remove_ads') return save.economy.adsRemoved;
    if (product.id === 'pro_lifetime') return save.economy.proUnlocked;
    return false;
  };

  const handleBuyProduct = async (product: ShopProductConfig) => {
    if (busyProductId || watchingAd || isOwned(product)) return;
    setBusyProductId(product.id);
    setNotice(null);
    try {
      const result = await getPurchasesService().purchase(product.id);
      setSave(result.save);
      if (result.status === 'purchased') {
        setNotice(`${product.title} added!`);
      } else if (result.status === 'already_owned') {
        setNotice(`${product.title} is already owned.`);
      }
    } finally {
      setBusyProductId(null);
    }
  };

  const handleWatchCoinsAd = async () => {
    if (watchingAd || busyProductId || rewardedLeftToday <= 0) return;
    setWatchingAd(true);
    setNotice(null);
    try {
      const res = await getAdsService().showRewarded('shop_coins');
      const next = loadSave();
      setSave(next);
      if (res.rewarded) {
        playSfx('coin');
        setNotice(`+${REWARDED_AD_CONFIG.shopCoinsAmount} coins earned!`);
      }
    } finally {
      setWatchingAd(false);
    }
  };

  const handleBuyStreakFreeze = () => {
    const res = purchaseStreakFreeze();
    setSave(res.save);
    if (res.ok) {
      playSfx('coin');
      setNotice('Streak Freeze added!');
    } else if (res.reason === 'max_stack') {
      setNotice(
        `Streak Freezes are full (${BOOSTER_PRICES.streakFreezeMaxStack}/${BOOSTER_PRICES.streakFreezeMaxStack}).`
      );
    } else {
      setNotice(
        `Need ${BOOSTER_PRICES.streakFreeze} coins for a Streak Freeze.`
      );
    }
  };

  const freezesAtMax =
    save.daily.streakFreezes >= BOOSTER_PRICES.streakFreezeMaxStack;

  return (
    <div className="relative flex min-h-dvh w-full flex-col gap-[var(--md-space-4)] px-[var(--md-space-4)] py-[var(--md-space-6)]">
      {/* Header */}
      <header className="flex items-center justify-between gap-[var(--md-space-2)]">
        <div className="flex min-w-0 items-center gap-[var(--md-space-2)]">
          <IconButton
            aria-label="Back"
            onClick={() => {
              playSfx('tap');
              onBack();
            }}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </IconButton>
          <div className="flex min-w-0 flex-wrap items-center gap-[var(--md-space-2)]">
            <h1 className="font-display text-2xl font-bold leading-tight break-words text-[var(--md-text)]">
              Shop
            </h1>
            {IS_DEMO && (
              <span
                aria-label="DEMO shop mode"
                className="shrink-0 rounded-[var(--md-radius-sm)] border border-[var(--md-gold)]/60 bg-[var(--md-gold)]/15 px-[var(--md-space-2)] py-[2px] font-display text-[11px] font-bold tracking-wider uppercase text-[var(--md-gold)]"
              >
                DEMO
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-[var(--md-space-3)]">
          <div
            aria-label={`Streak freezes: ${save.daily.streakFreezes}`}
            className="flex items-center gap-1 font-display text-sm font-bold tabular-nums text-[var(--md-text)]"
          >
            <Snowflake
              aria-hidden="true"
              className="h-4 w-4 text-[var(--md-violet)]"
            />
            <span>{save.daily.streakFreezes}</span>
          </div>

          <div
            aria-label={`Coins: ${save.coins}`}
            className="flex items-center gap-[var(--md-space-1)] font-display text-base font-bold tabular-nums text-[var(--md-text)]"
          >
            <CoinIcon className="h-5 w-5 shrink-0" />
            <span>{save.coins}</span>
          </div>
        </div>
      </header>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-[var(--md-radius-md)] border border-[var(--md-mint)]/50 bg-[var(--md-mint)]/15 px-[var(--md-space-3)] py-[var(--md-space-2)] text-center text-xs font-bold text-[var(--md-text)]"
        >
          {notice}
        </div>
      )}

      <main className="flex flex-1 flex-col gap-[var(--md-space-4)] pb-[var(--md-space-6)]">
        {/* Free Coins & Daily Streak Freeze */}
        <section className="flex flex-col gap-[var(--md-space-2)]">
          <h2 className="font-display text-sm font-bold tracking-wide uppercase text-[var(--md-text-muted)]">
            Boosters & Free Coins
          </h2>

          <Panel
            raised
            className="flex flex-col gap-[var(--md-space-3)] p-[var(--md-space-4)]"
          >
            <div className="flex items-center justify-between gap-[var(--md-space-3)]">
              <div className="flex min-w-0 items-center gap-[var(--md-space-3)]">
                <Tv
                  aria-hidden="true"
                  className="h-5 w-5 shrink-0 text-[var(--md-mint)]"
                />
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-[var(--md-text)]">
                    Watch for {REWARDED_AD_CONFIG.shopCoinsAmount} coins
                  </p>
                  <p className="text-xs text-[var(--md-text-muted)] tabular-nums">
                    {rewardedLeftToday} of {REWARDED_AD_CONFIG.shopMaxPerDay}{' '}
                    left today
                  </p>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                disabled={rewardedLeftToday <= 0 || watchingAd}
                onClick={handleWatchCoinsAd}
                className="shrink-0"
              >
                {rewardedLeftToday > 0 ? '+30 Coins' : 'Daily Limit'}
              </Button>
            </div>

            <div className="h-px bg-[var(--md-hairline)]" />

            <div className="flex items-center justify-between gap-[var(--md-space-3)]">
              <div className="flex min-w-0 items-center gap-[var(--md-space-3)]">
                <Snowflake
                  aria-hidden="true"
                  className="h-5 w-5 shrink-0 text-[var(--md-violet)]"
                />
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-[var(--md-text)]">
                    Streak Freeze
                  </p>
                  <p className="text-xs text-[var(--md-text-muted)] tabular-nums">
                    Saves a Daily streak once · Stack {save.daily.streakFreezes}/
                    {BOOSTER_PRICES.streakFreezeMaxStack}
                  </p>
                </div>
              </div>
              <Button
                variant="surface"
                size="sm"
                disabled={freezesAtMax}
                onClick={handleBuyStreakFreeze}
                className="shrink-0 tabular-nums"
              >
                <CoinIcon className="h-4 w-4 shrink-0" />
                {freezesAtMax ? 'Full' : BOOSTER_PRICES.streakFreeze}
              </Button>
            </div>
          </Panel>
        </section>

        {/* Starter Pack (one-time) */}
        <section className="flex flex-col gap-[var(--md-space-2)]">
          <h2 className="font-display text-sm font-bold tracking-wide uppercase text-[var(--md-text-muted)]">
            Starter Pack
          </h2>

          <Panel className="flex flex-col gap-[var(--md-space-3)] border-[var(--md-gold)]/50 p-[var(--md-space-4)]">
            <div className="flex items-start justify-between gap-[var(--md-space-3)]">
              <div className="flex min-w-0 items-start gap-[var(--md-space-3)]">
                <Package
                  aria-hidden="true"
                  className="mt-0.5 h-6 w-6 shrink-0 text-[var(--md-gold)]"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-[var(--md-space-2)]">
                    <p className="font-display text-base font-bold text-[var(--md-text)]">
                      {starterPack.title}
                    </p>
                    <span className="rounded-[var(--md-radius-sm)] bg-[var(--md-gold)]/20 px-1.5 py-[1px] font-display text-[10px] font-bold uppercase text-[var(--md-gold)]">
                      One-time
                    </span>
                  </div>
                  <p className="mt-[2px] text-xs leading-relaxed text-[var(--md-text-muted)]">
                    {starterPack.subtitle}
                  </p>
                </div>
              </div>
            </div>

            <Button
              variant="primary"
              size="md"
              disabled={isOwned(starterPack) || busyProductId !== null}
              onClick={() => handleBuyProduct(starterPack)}
              className="w-full"
            >
              {isOwned(starterPack) ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Claimed
                </>
              ) : (
                starterPack.priceDisplay
              )}
            </Button>
          </Panel>
        </section>

        {/* Upgrades: Pro & Remove Ads */}
        <section className="flex flex-col gap-[var(--md-space-2)]">
          <h2 className="font-display text-sm font-bold tracking-wide uppercase text-[var(--md-text-muted)]">
            Upgrades
          </h2>

          <div className="flex flex-col gap-[var(--md-space-3)]">
            <Panel
              raised
              className="flex flex-col gap-[var(--md-space-3)] border-[var(--md-violet)]/40 p-[var(--md-space-4)]"
            >
              <div className="flex items-start justify-between gap-[var(--md-space-3)]">
                <div className="flex min-w-0 items-start gap-[var(--md-space-3)]">
                  <Crown
                    aria-hidden="true"
                    className="mt-0.5 h-5 w-5 shrink-0 text-[var(--md-violet)]"
                  />
                  <div className="min-w-0">
                    <p className="font-display text-base font-bold text-[var(--md-text)]">
                      {proProduct.title}
                    </p>
                    <p className="mt-[2px] text-xs leading-relaxed text-[var(--md-text-muted)]">
                      {proProduct.subtitle}
                    </p>
                  </div>
                </div>
                <Button
                  variant={isOwned(proProduct) ? 'surface' : 'secondary'}
                  size="sm"
                  disabled={isOwned(proProduct) || busyProductId !== null}
                  onClick={() => handleBuyProduct(proProduct)}
                  className="shrink-0 tabular-nums"
                >
                  {isOwned(proProduct) ? 'Unlocked' : proProduct.priceDisplay}
                </Button>
              </div>
              {onOpenStats && (
                <Button
                  variant="surface"
                  size="sm"
                  onClick={onOpenStats}
                  className="w-full"
                >
                  <BarChart3 className="h-4 w-4" aria-hidden="true" />
                  {save.economy.proUnlocked ? 'Open Stats Page' : 'Preview Stats Page'}
                </Button>
              )}
            </Panel>

            <Panel
              raised
              className="flex items-center justify-between gap-[var(--md-space-3)] p-[var(--md-space-4)]"
            >
              <div className="flex min-w-0 items-start gap-[var(--md-space-3)]">
                <Sparkles
                  aria-hidden="true"
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--md-mint)]"
                />
                <div className="min-w-0">
                  <p className="font-display text-base font-bold text-[var(--md-text)]">
                    {removeAdsProduct.title}
                  </p>
                  <p className="mt-[2px] text-xs leading-relaxed text-[var(--md-text-muted)]">
                    {adsRemovedActive && !save.economy.adsRemoved
                      ? '7-day Starter pass active · Upgrade to permanent'
                      : removeAdsProduct.subtitle}
                  </p>
                </div>
              </div>
              <Button
                variant="surface"
                size="sm"
                disabled={isOwned(removeAdsProduct) || busyProductId !== null}
                onClick={() => handleBuyProduct(removeAdsProduct)}
                className="shrink-0 tabular-nums"
              >
                {isOwned(removeAdsProduct)
                  ? 'Active'
                  : removeAdsProduct.priceDisplay}
              </Button>
            </Panel>
          </div>
        </section>

        {/* Coin Packs */}
        <section className="flex flex-col gap-[var(--md-space-2)]">
          <h2 className="font-display text-sm font-bold tracking-wide uppercase text-[var(--md-text-muted)]">
            Coin Packs
          </h2>

          <div className="grid grid-cols-2 gap-[var(--md-space-2)]">
            {coinPacks.map((pack) => (
              <Panel
                key={pack.id}
                raised
                className="flex flex-col justify-between gap-[var(--md-space-3)] p-[var(--md-space-3)]"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-1">
                    <CoinIcon className="h-5 w-5 shrink-0" />
                    {pack.badge && (
                      <span className="rounded-[var(--md-radius-sm)] bg-[var(--md-mint)]/18 px-1.5 py-[1px] font-display text-[10px] font-bold text-[var(--md-mint)]">
                        {pack.badge}
                      </span>
                    )}
                  </div>
                  <p className="font-display text-base font-bold tabular-nums text-[var(--md-text)]">
                    {pack.title}
                  </p>
                  <p className="text-[11px] leading-snug text-[var(--md-text-muted)]">
                    {pack.subtitle}
                  </p>
                </div>

                <Button
                  variant="surface"
                  size="sm"
                  disabled={busyProductId !== null}
                  onClick={() => handleBuyProduct(pack)}
                  className="w-full tabular-nums"
                >
                  {pack.priceDisplay}
                </Button>
              </Panel>
            ))}
          </div>
        </section>

        {/* Fair-Play Pledge shortcut */}
        <div className="pt-[var(--md-space-2)] text-center">
          <Button
            variant="surface"
            size="sm"
            onClick={() => setFairPlayOpen(true)}
            className="w-full"
          >
            <ShieldCheck
              className="h-4 w-4 text-[var(--md-mint)]"
              aria-hidden="true"
            />
            Read our Fair-Play Pledge
          </Button>
        </div>
      </main>

      <FairPlayModal
        open={fairPlayOpen}
        onClose={() => setFairPlayOpen(false)}
      />
    </div>
  );
}
