import { getShopProduct, type ShopProductConfig, type ShopProductId } from '../config/economy';
import {
  applyShopProductPurchase,
  loadSave,
  type SaveData,
} from '../state/save';

export interface PurchaseResult {
  status: 'purchased' | 'cancelled' | 'already_owned';
  productId: ShopProductId;
  save: SaveData;
}

export interface PurchasesService {
  readonly isDemo: boolean;
  purchase(productId: ShopProductId): Promise<PurchaseResult>;
}

export type DemoPurchasePresenter = (
  product: ShopProductConfig
) => Promise<boolean>;

let registeredPresenter: DemoPurchasePresenter | null = null;

export function setDemoPurchasePresenter(
  presenter: DemoPurchasePresenter | null
): void {
  registeredPresenter = presenter;
}

export class DemoPurchases implements PurchasesService {
  readonly isDemo = true;

  async purchase(productId: ShopProductId): Promise<PurchaseResult> {
    const product = getShopProduct(productId);
    const current = loadSave();

    if (
      (productId === 'starter_pack' && current.economy.starterPackPurchased) ||
      (productId === 'remove_ads' && current.economy.adsRemoved) ||
      (productId === 'pro_lifetime' && current.economy.proUnlocked)
    ) {
      return {
        status: 'already_owned',
        productId,
        save: current,
      };
    }

    const confirmed = registeredPresenter
      ? await registeredPresenter(product)
      : true;

    if (!confirmed) {
      return {
        status: 'cancelled',
        productId,
        save: loadSave(),
      };
    }

    const applied = applyShopProductPurchase(productId);
    if (!applied.ok) {
      return {
        status: 'already_owned',
        productId,
        save: applied.save,
      };
    }

    return {
      status: 'purchased',
      productId,
      save: applied.save,
    };
  }
}

let activePurchasesService: PurchasesService = new DemoPurchases();

export function getPurchasesService(): PurchasesService {
  return activePurchasesService;
}

export function setPurchasesService(service: PurchasesService): void {
  activePurchasesService = service;
}
