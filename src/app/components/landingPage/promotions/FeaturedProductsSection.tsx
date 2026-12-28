"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getFeaturedProducts, reportPromoEvents, withProducts } from "@/src/services/buyer/promotionService";
import ProductCard from "../ProductCard";
import { RailItem } from "../ProductRail";
import { useStorefrontSection } from "./useStorefrontSection";

const ROTATE_MS = 2000; // SRS SR-ULP-017

/** One scroll position: card width plus the flex gap. */
function stepOf(scroller: HTMLElement | null) {
  const first = scroller?.firstElementChild as HTMLElement | null;
  return first ? first.offsetWidth + 12 : 0;
}

async function load(signedIn: boolean) {
  const section = await getFeaturedProducts(signedIn);
  const data = await withProducts(section.products);
  reportPromoEvents("FEATURED_PRODUCT", data.map((item) => item.productId), "IMPRESSION");
  return { data, refreshInMs: Date.parse(section.nextRotationAt) - Date.parse(section.serverNow) };
}

/** Premium (paid) listings in an auto-rotating carousel that pauses while hovered or focused (SR-ULP-017..027). */
export default function FeaturedProductsSection() {
  const items = useStorefrontSection(load);
  const scroller = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [active, setActive] = useState(0);
  const [positions, setPositions] = useState(1);
  const count = items?.length ?? 0;

  const goTo = useCallback((index: number) => {
    const el = scroller.current;
    if (el) el.scrollTo({ left: index * stepOf(scroller.current), behavior: "smooth" });
  }, []);

  // How many distinct scroll positions exist: 1 when everything already fits.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const measure = () => {
      const width = stepOf(scroller.current);
      setPositions(width ? Math.max(1, Math.ceil((el.scrollWidth - el.clientWidth) / width) + 1) : 1);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [count]);

  useEffect(() => {
    if (paused || positions < 2) return;
    const timer = setInterval(() => goTo((active + 1) % positions), ROTATE_MS);
    return () => clearInterval(timer);
  }, [paused, positions, active, goTo]);

  if (!items || items.length === 0) return null;

  const arrow =
    "flex h-8 w-8 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-600 hover:border-primary-700 hover:text-primary-700";

  return (
    <section
      className="pt-5"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-gray-900 sm:text-2xl">Featured Products</h2>
          <p className="mt-0.5 text-sm text-gray-500">Promoted by sellers</p>
        </div>
        {positions > 1 && (
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Previous featured product" className={arrow} onClick={() => goTo((active - 1 + positions) % positions)}>
              <ChevronLeft size={16} />
            </button>
            <button type="button" aria-label="Next featured product" className={arrow} onClick={() => goTo((active + 1) % positions)}>
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>
      <div
        ref={scroller}
        onScroll={(e) => {
          const width = stepOf(scroller.current);
          if (width) setActive(Math.min(positions - 1, Math.round(e.currentTarget.scrollLeft / width)));
        }}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map(({ productId, product }) => (
          <RailItem key={productId}>
            <div className="h-full" onClickCapture={() => reportPromoEvents("FEATURED_PRODUCT", [productId], "CLICK")}>
              <ProductCard compact product={product} />
            </div>
          </RailItem>
        ))}
      </div>
      {positions > 1 && (
        <div className="flex justify-center gap-1.5">
          {Array.from({ length: positions }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Show featured slide ${i + 1}`}
              aria-current={i === active}
              onClick={() => goTo(i)}
              className={`h-1.5 rounded-full transition-all ${i === active ? "w-4 bg-primary-700" : "w-1.5 bg-gray-300"}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
