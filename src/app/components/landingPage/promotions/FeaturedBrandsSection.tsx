"use client";

import Link from "next/link";
import { getFeaturedBrands, getSellerLogos, reportPromoEvents } from "@/src/services/buyer/promotionService";
import { RailShell } from "../ProductRail";
import { useStorefrontSection } from "./useStorefrontSection";

async function load() {
  const [strip, logos] = await Promise.all([getFeaturedBrands(), getSellerLogos()]);
  reportPromoEvents("BRAND", strip.brands.map((brand) => brand.sellerId), "IMPRESSION");
  const brands = strip.brands.map((brand) => ({ ...brand, logoUrl: logos.get(brand.sellerId) }));
  return { data: brands, refreshInMs: Date.parse(strip.nextRotationAt) - Date.parse(strip.serverNow) };
}

/** Logos of the sellers featured today; each opens a page with only that seller's products. */
export default function FeaturedBrandsSection() {
  const brands = useStorefrontSection(load);
  if (!brands || brands.length === 0) return null;

  return (
    <RailShell title="Featured Brands" subtitle="Shop from featured sellers">
      {brands.map((brand) => (
        <Link
          key={brand.sellerId}
          href={`/featured-sellers/${encodeURIComponent(brand.sellerId)}`}
          title={brand.name}
          onClick={() => reportPromoEvents("BRAND", [brand.sellerId], "CLICK")}
          className="flex w-[148px] shrink-0 snap-start flex-col items-center gap-2 rounded-xl border border-gray-200 bg-white p-3 no-underline shadow-sm hover:border-primary-300 hover:no-underline hover:shadow-md"
        >
          {brand.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={brand.logoUrl} alt="" loading="lazy" className="h-16 w-full object-contain" />
          ) : (
            <span className="flex h-16 w-16 items-center justify-center rounded-xl bg-primary-50 text-2xl font-bold text-primary-800">
              {brand.name.charAt(0).toUpperCase()}
            </span>
          )}
          <span className="w-full truncate text-center text-sm font-semibold text-gray-900">{brand.name}</span>
          {brand.tagline && <span className="w-full truncate text-center text-[11px] text-gray-500">{brand.tagline}</span>}
        </Link>
      ))}
    </RailShell>
  );
}
