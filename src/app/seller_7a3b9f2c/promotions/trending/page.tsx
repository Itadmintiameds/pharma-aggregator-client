"use client";

import { PageTitle, Panel, Table, useLoad, when } from "../ui";
import { publishedProducts, seller } from "@/src/services/seller/sellerPromotionService";

interface Trending {
  computedAt?: string | null;
  stale?: boolean;
  ranked?: { rank: number; productId: string; score: number; purchasingBuyers: number; cartBuyers: number; viewBuyers: number }[];
}

export default function SellerTrending() {
  const trending = useLoad(() => seller.get<Trending>("/seller-promotions/trending"), "trending");
  const products = useLoad(publishedProducts, "products");
  const nameOf = (id: string) => products.data?.find((p) => p.productId === id)?.productName ?? id;

  return (
    <>
      <PageTitle title="Trending Products" subtitle="Where your products stand. Ranking is automatic and cannot be bought." />
      <Panel title="My trending products">
        {trending.data?.computedAt && <p className="mb-2 text-xs text-gray-500">Calculated {when(trending.data.computedAt)}</p>}
        <Table
          head={["Rank", "Product", "Score", "Buyers", "Added to cart", "Viewed"]}
          error={trending.error}
          empty="None of your products is trending right now."
          rows={trending.data ? (trending.data.ranked ?? []).map((r) => [r.rank, nameOf(r.productId), r.score, r.purchasingBuyers, r.cartBuyers, r.viewBuyers]) : null}
        />
      </Panel>
    </>
  );
}
