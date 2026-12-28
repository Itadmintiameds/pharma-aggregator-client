"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Zap } from "lucide-react";
import { DealCard, getDeals, reportPromoEvents, withProducts } from "@/src/services/buyer/promotionService";
import ProductCard from "../ProductCard";
import { useStorefrontSection } from "./useStorefrontSection";

async function load(signedIn: boolean) {
  const deals: DealCard[] = await getDeals(signedIn);
  const data = await withProducts(deals);
  reportPromoEvents("DEAL", data.map((deal) => deal.dealId), "IMPRESSION");
  // All deals end at the same midnight; reload then so expired ones disappear. Recheck every 5 minutes for
  // sold-out allocations.
  return { data, refreshInMs: data.length ? Math.min(Date.parse(data[0].endsAt) - Date.now(), 300_000) : 300_000 };
}

const ARROW =
  "hidden h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white hover:text-primary-900 sm:flex";

/** Time left as three boxes; all deals end at the same midnight, so one countdown serves the whole panel. */
function Countdown({ remainingMs }: { remainingMs: number }) {
  const total = Math.max(0, Math.floor(remainingMs / 1000));
  const parts = [
    { label: "Hrs", value: Math.floor(total / 3600) },
    { label: "Mins", value: Math.floor((total % 3600) / 60) },
    { label: "Secs", value: total % 60 },
  ];
  return (
    <div className="flex items-center gap-2" role="timer">
      <span className="text-xs font-semibold uppercase tracking-wide text-white/80">Ends in</span>
      {parts.map((part) => (
        <span key={part.label} className="flex w-12 flex-col items-center rounded-lg bg-white py-1 shadow-sm">
          <span className="text-lg font-bold leading-tight tabular-nums text-primary-900">{String(part.value).padStart(2, "0")}</span>
          <span className="text-[9px] font-semibold uppercase text-gray-500">{part.label}</span>
        </span>
      ))}
    </div>
  );
}

/** Today's seller-scheduled deals in a highlighted panel with a countdown (SR-ULP-069..088). No auto-scroll. */
export default function DealsSection() {
  const deals = useStorefrontSection(load);
  const [now, setNow] = useState(() => Date.now());
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const live = deals?.filter((deal) => Date.parse(deal.endsAt) > now) ?? [];
  if (live.length === 0) return null;

  const scrollBy = (dir: 1 | -1) => {
    const el = scroller.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };

  return (
    <section className="pt-6" aria-labelledby="deals-heading">
      <div className="rounded-2xl bg-gradient-to-br from-primary-900 via-primary-800 to-primary-700 p-4 shadow-lg sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-400 text-primary-900">
              <Zap size={22} fill="currentColor" />
            </span>
            <div>
              <h2 id="deals-heading" className="text-xl font-bold text-white sm:text-2xl">Deal of the Day</h2>
              <p className="text-sm text-white/80">Today&apos;s prices, until midnight or while the offer quantity lasts</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Countdown remainingMs={Date.parse(live[0].endsAt) - now} />
            <button type="button" aria-label="Scroll deals left" onClick={() => scrollBy(-1)} className={ARROW}>
              <ChevronLeft size={18} />
            </button>
            <button type="button" aria-label="Scroll deals right" onClick={() => scrollBy(1)} className={ARROW}>
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
        <div ref={scroller} className="flex snap-x snap-mandatory gap-3 overflow-x-auto pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {live.map((deal) => (
            <div
              key={deal.dealId}
              className="relative min-w-[164px] flex-1 basis-[180px] snap-start sm:max-w-[240px]"
              onClickCapture={() => reportPromoEvents("DEAL", [deal.dealId], "CLICK")}
            >
              <span className="absolute -top-2 right-2 z-10 flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold uppercase text-primary-900 shadow">
                <Zap size={10} fill="currentColor" /> Today only
              </span>
              <ProductCard
                compact
                product={deal.product}
                dealPrice={deal.dealPrice != null ? { price: deal.dealPrice, was: deal.listPrice } : undefined}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
