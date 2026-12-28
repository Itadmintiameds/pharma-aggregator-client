import api from "@/src/lib/api";
import { getProductList } from "@/src/services/product/ProductService";

// Seller side of the landing-page promotions (product-service /seller-deals, /seller-featured, /seller-brands,
// /seller-promotions). The seller is identified by the JWT, never by an id we send. Fees are before GST.

const unwrap = <T>(body: unknown): T => {
  const wrapped = body as { data?: unknown } | null;
  return (wrapped && typeof wrapped === "object" && "data" in wrapped ? wrapped.data : body) as T;
};

/** Failures carry the server's own message ("The deal must be at least 5% below..."), so it is shown as is. */
async function call<T>(request: Promise<{ data: unknown }>): Promise<T> {
  try {
    return unwrap<T>((await request).data);
  } catch (error) {
    const body = (error as { response?: { data?: { message?: string; data?: unknown } } }).response?.data;
    const details = body?.data && typeof body.data === "object" ? Object.values(body.data as Record<string, string>).join(", ") : "";
    throw new Error([body?.message, details].filter(Boolean).join(": ") || (error as Error).message);
  }
}

export const seller = {
  get: <T>(path: string) => call<T>(api.get(path)),
  post: <T>(path: string, body?: unknown) => call<T>(api.post(path, body)),
  put: <T>(path: string, body: unknown) => call<T>(api.put(path, body)),
};

export interface SellerBatch {
  pricingId: string;
  batchLotNumber?: string;
  sellingPrice?: number;
  discountPercentage?: number;
  stockQuantity?: number;
  expiryDate?: string;
}

export interface SellerProduct {
  productId: string;
  productName: string;
  status?: string;
  pricingDetails?: SellerBatch[];
}

/** Only published listings can be promoted. */
export async function publishedProducts(): Promise<SellerProduct[]> {
  const list = (await getProductList()) as SellerProduct[];
  return (Array.isArray(list) ? list : []).filter((p) => p.status === "PUBLISHED");
}

/** Today (offset 0) or a later day, as yyyy-MM-dd in India time. */
export const isoDay = (offset = 0) =>
  new Date(Date.now() + offset * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
