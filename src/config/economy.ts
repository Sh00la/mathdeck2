// Single source of truth for Mathdeck economy pricing, caps, ad rules, and DEMO mode flag.

export const IS_DEMO = true;

export const BOOSTER_PRICES = {
  hintExtra: 20,
  extraRewind: 30,
  plusThreeMoves: 40,
  streakFreeze: 100,
  streakFreezeMaxStack: 2,
} as const;

export const REWARDED_AD_CONFIG = {
  shopCoinsAmount: 30,
  shopMaxPerDay: 5,
  outOfMovesBonusMoves: 3,
} as const;

export const PRO_BENEFITS_CONFIG = {
  dailyExtraHintsPerDay: 5,
} as const;

export const INTERSTITIAL_CONFIG = {
  minQuestLevel: 8,
  minIntervalMs: 150_000, // 2.5 minutes
  levelsPerAd: 3,
} as const;

export type ShopProductId =
  | 'coins_500'
  | 'coins_1200'
  | 'coins_3000'
  | 'coins_8000'
  | 'remove_ads'
  | 'starter_pack'
  | 'pro_lifetime';

export type ShopSectionId = 'coins' | 'bundles' | 'upgrades';

export interface ShopProductConfig {
  id: ShopProductId;
  section: ShopSectionId;
  title: string;
  subtitle: string;
  priceDisplay: string;
  coinsGranted?: number;
  streakFreezesGranted?: number;
  removeAdsPermanent?: boolean;
  removeAdsDays?: number;
  unlocksPro?: boolean;
  oneTime?: boolean;
  badge?: string;
}

export const SHOP_PRODUCTS: readonly ShopProductConfig[] = [
  {
    id: 'coins_500',
    section: 'coins',
    title: '500 Coins',
    subtitle: 'Handful of coins for hints & boosters',
    priceDisplay: 'US$0.99',
    coinsGranted: 500,
  },
  {
    id: 'coins_1200',
    section: 'coins',
    title: '1,200 Coins',
    subtitle: 'Popular pouch for Quest & Daily',
    priceDisplay: 'US$1.99',
    coinsGranted: 1200,
    badge: '+20%',
  },
  {
    id: 'coins_3000',
    section: 'coins',
    title: '3,000 Coins',
    subtitle: 'Big chest of coins',
    priceDisplay: 'US$4.99',
    coinsGranted: 3000,
    badge: '+50%',
  },
  {
    id: 'coins_8000',
    section: 'coins',
    title: '8,000 Coins',
    subtitle: 'Vault bundle for long runs',
    priceDisplay: 'US$9.99',
    coinsGranted: 8000,
    badge: 'Best value',
  },
  {
    id: 'starter_pack',
    section: 'bundles',
    title: 'Starter Pack',
    subtitle: '1,000 coins + 3 Streak Freezes + Remove Ads for 7 days',
    priceDisplay: 'US$1.99',
    coinsGranted: 1000,
    streakFreezesGranted: 3,
    removeAdsDays: 7,
    oneTime: true,
    badge: 'One-time',
  },
  {
    id: 'remove_ads',
    section: 'upgrades',
    title: 'Remove Ads',
    subtitle: 'No interstitial ads between levels forever (optional rewards stay)',
    priceDisplay: 'US$3.99',
    removeAdsPermanent: true,
    oneTime: true,
  },
  {
    id: 'pro_lifetime',
    section: 'upgrades',
    title: 'Pro (Lifetime)',
    subtitle: 'Unlocks all themes, daily-hint bundle (5/day), and Stats page',
    priceDisplay: 'US$7.99',
    unlocksPro: true,
    oneTime: true,
    badge: 'Lifetime',
  },
] as const;

export function getShopProduct(productId: ShopProductId): ShopProductConfig {
  const found = SHOP_PRODUCTS.find((p) => p.id === productId);
  if (!found) {
    throw new Error(`Unknown shop product: ${productId}`);
  }
  return found;
}
