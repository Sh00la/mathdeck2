import { INTERSTITIAL_CONFIG } from '../config/economy';
import {
  getShopRewardedRemainingToday,
  hasActiveAdsRemoved,
  loadSave,
  recordInterstitialShown,
  recordShopRewardedWatch,
  writeSave,
  type SaveData,
} from '../state/save';

export type RewardedPlacement =
  | 'shop_coins'
  | 'out_of_moves_hint'
  | 'out_of_moves_plus_moves';

export interface RewardedAdResult {
  rewarded: boolean;
  placement: RewardedPlacement;
}

export interface InterstitialContext {
  mode: 'quest' | 'daily' | 'zen' | 'learn' | 'pairrush' | 'free';
  questLevelNumber?: number;
  /** Interstitials may only be evaluated on transitions between levels, never mid-level. */
  isTransition?: boolean;
  isFirstSession?: boolean;
  nowMs?: number;
}

export type InterstitialBlockReason =
  | 'ok'
  | 'not_transition'
  | 'mode_blocked'
  | 'level_too_low'
  | 'first_session'
  | 'ads_removed'
  | 'not_enough_levels'
  | 'cooldown_active';

export interface InterstitialDecision {
  shouldShow: boolean;
  reason: InterstitialBlockReason;
}

export interface DemoAdRequest {
  kind: 'rewarded' | 'interstitial';
  label: string;
  placement?: RewardedPlacement;
}

export type DemoAdPresenter = (request: DemoAdRequest) => Promise<boolean>;

let registeredAdPresenter: DemoAdPresenter | null = null;
let sessionBootInitialized = false;
let isFirstSessionRuntime = true;

export function setDemoAdPresenter(presenter: DemoAdPresenter | null): void {
  registeredAdPresenter = presenter;
}

export function markEconomySessionStarted(): boolean {
  if (sessionBootInitialized) {
    return isFirstSessionRuntime;
  }
  sessionBootInitialized = true;
  const save = loadSave();
  isFirstSessionRuntime = save.economy.sessionsStarted === 0;
  writeSave({
    ...save,
    economy: {
      ...save.economy,
      sessionsStarted: save.economy.sessionsStarted + 1,
    },
  });
  return isFirstSessionRuntime;
}

export function getIsFirstSession(): boolean {
  if (!sessionBootInitialized) {
    return loadSave().economy.sessionsStarted === 0;
  }
  return isFirstSessionRuntime;
}

export function resetSessionBootForTests(): void {
  sessionBootInitialized = false;
  isFirstSessionRuntime = true;
}

export function evaluateInterstitialEligibility(
  save: SaveData,
  context: InterstitialContext
): InterstitialDecision {
  const nowMs = context.nowMs ?? Date.now();

  if (context.isTransition === false) {
    return { shouldShow: false, reason: 'not_transition' };
  }

  if (context.mode !== 'quest') {
    return { shouldShow: false, reason: 'mode_blocked' };
  }

  if ((context.questLevelNumber ?? 0) < INTERSTITIAL_CONFIG.minQuestLevel) {
    return { shouldShow: false, reason: 'level_too_low' };
  }

  const firstSession = context.isFirstSession ?? getIsFirstSession();
  if (firstSession) {
    return { shouldShow: false, reason: 'first_session' };
  }

  if (hasActiveAdsRemoved(save, nowMs)) {
    return { shouldShow: false, reason: 'ads_removed' };
  }

  if (
    save.economy.interstitial.levelsCompletedSinceLast <
    INTERSTITIAL_CONFIG.levelsPerAd
  ) {
    return { shouldShow: false, reason: 'not_enough_levels' };
  }

  const lastShown = save.economy.interstitial.lastShownAtMs;
  if (
    lastShown !== null &&
    nowMs - lastShown < INTERSTITIAL_CONFIG.minIntervalMs
  ) {
    return { shouldShow: false, reason: 'cooldown_active' };
  }

  return { shouldShow: true, reason: 'ok' };
}

export interface AdsService {
  readonly isDemo: boolean;
  showRewarded(placement: RewardedPlacement): Promise<RewardedAdResult>;
  maybeShowInterstitial(context: InterstitialContext): Promise<boolean>;
}

const PLACEMENT_LABELS: Record<RewardedPlacement, string> = {
  shop_coins: 'Reward: +30 Coins',
  out_of_moves_hint: 'Reward: Free Optimal Hint',
  out_of_moves_plus_moves: 'Reward: +3 Moves',
};

export class DemoAds implements AdsService {
  readonly isDemo = true;

  async showRewarded(placement: RewardedPlacement): Promise<RewardedAdResult> {
    if (placement === 'shop_coins' && getShopRewardedRemainingToday() <= 0) {
      return { rewarded: false, placement };
    }

    const completed = registeredAdPresenter
      ? await registeredAdPresenter({
          kind: 'rewarded',
          label: PLACEMENT_LABELS[placement],
          placement,
        })
      : true;

    if (!completed) {
      return { rewarded: false, placement };
    }

    if (placement === 'shop_coins') {
      const recorded = recordShopRewardedWatch();
      return { rewarded: recorded.ok, placement };
    }

    return { rewarded: true, placement };
  }

  async maybeShowInterstitial(context: InterstitialContext): Promise<boolean> {
    const nowMs = context.nowMs ?? Date.now();
    const save = loadSave();
    const decision = evaluateInterstitialEligibility(save, {
      ...context,
      nowMs,
    });
    if (!decision.shouldShow) {
      return false;
    }

    const completed = registeredAdPresenter
      ? await registeredAdPresenter({
          kind: 'interstitial',
          label: 'Between levels',
        })
      : true;

    if (completed) {
      recordInterstitialShown(nowMs);
    }
    return completed;
  }
}

let activeAdsService: AdsService = new DemoAds();

export function getAdsService(): AdsService {
  return activeAdsService;
}

export function setAdsService(service: AdsService): void {
  activeAdsService = service;
}
