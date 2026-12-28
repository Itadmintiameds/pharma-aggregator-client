"use client";

import Link from "next/link";
import { Baby, Package, Pill, Sparkles, Sprout, Stethoscope, LucideIcon } from "lucide-react";

/**
 * The six top-level storefront categories (ids match tm_category / the search `categoryId` filter, see
 * utils/storefrontCategories.ts). A fixed list, so a category never disappears just because it has no products yet.
 */
const TILES: { id: number; label: string; Icon: LucideIcon }[] = [
  { id: 1, label: "Drugs", Icon: Pill },
  { id: 2, label: "Supplements", Icon: Sprout },
  { id: 3, label: "Food & Infant", Icon: Baby },
  { id: 4, label: "Personal Care", Icon: Sparkles },
  { id: 5, label: "Consumables", Icon: Package },
  { id: 6, label: "Equipment", Icon: Stethoscope },
];

/** "Shop by Category": one tile per top-level category, each with its icon. */
export default function CategoryTiles() {
  return (
    <section className="py-4">
      <h2 className="mb-3 text-xl font-semibold text-gray-900 sm:text-2xl">Shop by Category</h2>
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(112px,1fr))]">
        {TILES.map(({ id, label, Icon }) => (
          <Link
            key={id}
            href={`/search?categoryId=${id}`}
            className="group flex flex-col items-center gap-2 rounded-xl border border-gray-200 bg-white px-2 pb-3 pt-3.5 text-center shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary-700 hover:shadow-md"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-50 text-primary-800 transition-colors group-hover:bg-primary-900 group-hover:text-white">
              <Icon size={24} aria-hidden="true" />
            </span>
            <span className="line-clamp-2 text-xs font-semibold leading-snug text-primary-900">{label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
