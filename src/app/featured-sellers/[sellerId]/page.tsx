"use client";

import { useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import LandingHeader from "@/src/app/components/landingPage/LandingHeader";
import Footer from "@/src/app/components/landingPage/Footer";
import ProductCard, { ProductCardSkeleton } from "@/src/app/components/landingPage/ProductCard";
import { useStorefrontSection } from "@/src/app/components/landingPage/promotions/useStorefrontSection";
import { BrandPage, getBrandPage, withProducts } from "@/src/services/buyer/promotionService";
import { BuyerProduct } from "@/src/types/buyer/product";

const GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6";

interface Loaded {
  page: BrandPage | null;
  items: { productId: string; product: BuyerProduct }[];
}

/** Only the products of one featured seller. */
export default function BrandProductsPage() {
  const { sellerId } = useParams<{ sellerId: string }>();

  const load = useCallback(
    async (signedIn: boolean): Promise<{ data: Loaded }> => {
      try {
        const page = await getBrandPage(sellerId, signedIn);
        return { data: { page, items: await withProducts(page.products) } };
      } catch {
        // 404 = the seller is not featured today; any other failure gets the same message.
        return { data: { page: null, items: [] } };
      }
    },
    [sellerId]
  );
  const result = useStorefrontSection(load);

  return (
    <div className="min-h-screen">
      <LandingHeader />
      <main className="min-h-[60vh] bg-gray-100 pt-38">
        <div className="mx-auto max-w-[1400px] px-4 py-5 sm:px-6">
          {!result ? (
            <div className={GRID}>
              {Array.from({ length: 6 }, (_, i) => (
                <ProductCardSkeleton key={i} compact />
              ))}
            </div>
          ) : !result.page ? (
            <p className="py-16 text-center text-gray-600">
              This seller is not featured right now. <Link href="/">Back to home</Link>
            </p>
          ) : (
            <>
              <h1 className="text-2xl font-semibold text-gray-900">{result.page.brand.name}</h1>
              {result.page.description && <p className="mt-1 text-sm text-gray-500">{result.page.description}</p>}
              {result.items.length === 0 ? (
                <p className="py-16 text-center text-gray-600">No products are available from this seller right now.</p>
              ) : (
                <div className={`mt-4 ${GRID}`}>
                  {result.items.map(({ productId, product }) => (
                    <ProductCard key={productId} compact product={product} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
