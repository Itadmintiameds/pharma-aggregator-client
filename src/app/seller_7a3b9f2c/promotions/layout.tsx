"use client";

import { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const BASE = "/seller_7a3b9f2c/promotions";
const TABS = [
  { href: `${BASE}/deals`, label: "Deals of the Day" },
  { href: `${BASE}/featured`, label: "Featured Products" },
  { href: `${BASE}/brands`, label: "Featured Brands" },
  { href: `${BASE}/trending`, label: "Trending" },
];

export default function PromotionsLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-6">
      <nav aria-label="Promotions" className="flex gap-1 overflow-x-auto border-b border-gray-200">
        {TABS.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm font-semibold no-underline hover:no-underline ${
              pathname === tab.href ? "border-primary-800 text-primary-800" : "border-transparent text-gray-500"
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
