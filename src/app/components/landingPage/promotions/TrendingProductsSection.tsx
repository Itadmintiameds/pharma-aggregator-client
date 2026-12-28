"use client";

import { getTrendingProducts } from "@/src/services/buyer/promotionService";
import ProductCard from "../ProductCard";
import { RailItem, RailShell } from "../ProductRail";
import { useStorefrontSection } from "./useStorefrontSection";

async function load() {
  return { data: await getTrendingProducts(10) };
}

/** The server's trending ranking, hidden when it is empty. No auto-scroll (SR-ULP-102..116). */
export default function TrendingProductsSection() {
  const products = useStorefrontSection(load);
  if (!products || products.length === 0) return null;

  return (
    <RailShell title="Trending Products" subtitle="What buyers are ordering now">
      {products.map((product) => (
        <RailItem key={product.productId}>
          <ProductCard compact product={product} />
        </RailItem>
      ))}
    </RailShell>
  );
}
