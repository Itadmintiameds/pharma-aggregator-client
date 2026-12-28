import buyerApi from "@/src/lib/buyerApi";
import { getProductsByIds } from "@/src/services/buyer/buyerProductService";
import { searchResultToBuyerProduct } from "@/src/services/buyer/searchService";
import { BuyerProduct } from "@/src/types/buyer/product";
import { SearchProductResult } from "@/src/types/buyer/search";

// Landing-page promotion sections: Featured Products, Deal of the Day, Featured Brands (product-service
// /storefront/**) and Trending Products (search-service). The price-free endpoints are public; the "/priced"
// variants need a buyer token.

const PUBLIC = { skipAuthRedirect: true } as const;

export interface DealCard {
  dealId: number;
  productId: string;
  /** Deal and list price are null for anonymous visitors. */
  listPrice: number | null;
  dealPrice: number | null;
  remainingQuantity: number | null;
  endsAt: string;
}

export interface FeaturedSectionData {
  products: { productId: string }[];
  serverNow: string;
  nextRotationAt: string;
}

export interface BrandTile {
  sellerId: string;
  name: string;
  tagline: string | null;
  bannerUrl: string | null;
  productCount: number;
}

export interface BrandStrip {
  brands: BrandTile[];
  serverNow: string;
  nextRotationAt: string;
}

export interface BrandPage {
  brand: BrandTile;
  description: string | null;
  products: { productId: string }[];
}

/** The API wraps bodies as { status, message, data }. */
async function read<T>(path: string): Promise<T> {
  const body = (await buyerApi.get(path, PUBLIC)).data;
  return (body?.data ?? body) as T;
}

/** Signed-in buyers try the priced path first and fall back to the public one (e.g. the token just expired). */
async function getMaybePriced<T>(path: string, signedIn: boolean): Promise<T> {
  if (signedIn) {
    try {
      return await read<T>(`${path}/priced`);
    } catch {
      // fall through to the price-free response
    }
  }
  return read<T>(path);
}

export const getDeals = (signedIn: boolean) => getMaybePriced<DealCard[]>("/storefront/deals", signedIn);

export const getFeaturedProducts = (signedIn: boolean) =>
  getMaybePriced<FeaturedSectionData>("/storefront/featured-products", signedIn);

export const getBrandPage = (sellerId: string, signedIn: boolean) =>
  getMaybePriced<BrandPage>(`/storefront/featured-brands/${encodeURIComponent(sellerId)}`, signedIn);

export const getFeaturedBrands = () => read<BrandStrip>("/storefront/featured-brands");

/** Seller logos by seller id, from the public seller list. A missing logo is not an error: the tile shows an initial. */
export async function getSellerLogos(): Promise<Map<string, string>> {
  try {
    const sellers = await read<{ sellerId: string; sellerImageUrl: string | null }[]>("/sellers/public/brands");
    return new Map(sellers.flatMap((s) => (s.sellerImageUrl ? [[s.sellerId, s.sellerImageUrl] as const] : [])));
  } catch {
    return new Map();
  }
}

export async function getTrendingProducts(limit = 10): Promise<BuyerProduct[]> {
  const response = await buyerApi.get("/search/trending-products", { params: { limit }, ...PUBLIC });
  return ((response.data?.data ?? []) as SearchProductResult[]).map(searchResultToBuyerProduct);
}

/**
 * Promotion cards carry no packaging or stock, which the product card and cart need, so each one is completed
 * with the public product read. Products that cannot be read are dropped; the order of `items` is kept.
 */
export async function withProducts<T extends { productId: string }>(
  items: T[]
): Promise<(T & { product: BuyerProduct })[]> {
  const products = await getProductsByIds(items.map((item) => item.productId));
  const byId = new Map(products.map((product) => [product.productId, product]));
  return items.flatMap((item) => {
    const product = byId.get(item.productId);
    return product ? [{ ...item, product }] : [];
  });
}



export type PromoType = "DEAL" | "BRAND" | "FEATURED_PRODUCT";

/** Impression/click counts shown to sellers. Fire-and-forget: it must never break the page. */
export function reportPromoEvents(type: PromoType, itemKeys: (string | number)[], event: "IMPRESSION" | "CLICK") {
  if (itemKeys.length === 0) return;
  const events = itemKeys.slice(0, 20).map((key) => ({ type, itemKey: String(key), event }));
  buyerApi.post("/storefront/promo-events", { events }, PUBLIC).catch(() => {});
}
