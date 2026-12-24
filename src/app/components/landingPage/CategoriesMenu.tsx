"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Baby, ChevronDown, Package, Pill, Sparkles, Sprout, Stethoscope, LucideIcon } from "lucide-react";
import {
  getConsumableDeviceCategories,
  getNonConsumableDeviceCategories,
} from "@/src/services/product/ProductService";
import { getTherapeuticCategory } from "@/src/services/product/TherapeuticCategoryService";
import { getProductCategories as getFoodInfantProductCategories } from "@/src/services/product/FoodInfantService";
import { getCosmeticProductTypes } from "@/src/services/product/CosmeticService";

interface SubCategory {
  id: string | number;
  name: string;
}

// Short labels for the nav row; ids match the storefront categories used by the search filter.
const NAV_CATEGORIES: { id: number; label: string; fullName: string; Icon: LucideIcon }[] = [
  { id: 1, label: "Drugs", fullName: "Drugs", Icon: Pill },
  { id: 2, label: "Supplements", fullName: "Supplements / Nutraceuticals", Icon: Sprout },
  { id: 3, label: "Food & Infant", fullName: "Food & Infant Nutrition", Icon: Baby },
  { id: 4, label: "Personal Care", fullName: "Cosmetic & Personal Care", Icon: Sparkles },
  { id: 5, label: "Consumables", fullName: "Consumable Medical Devices & Equipment", Icon: Package },
  { id: 6, label: "Equipment", fullName: "Non-Consumable Medical Devices & Equipment", Icon: Stethoscope },
];

const toSubCategories = (raw: unknown, idKey: string, nameKey: string): SubCategory[] => {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => {
      const record = entry as Record<string, unknown>;
      return { id: record[idKey] as string | number, name: record[nameKey] as string };
    })
    .filter((s) => s.name);
};

async function fetchSubCategories(parentId: number): Promise<SubCategory[]> {
  switch (parentId) {
    case 1:
    case 2:
      return toSubCategories(await getTherapeuticCategory(parentId), "therapeuticCategoryId", "therapeuticCategory");
    case 3:
      return toSubCategories(await getFoodInfantProductCategories(3), "productCategoryId", "productCategory");
    case 4:
      return toSubCategories(await getCosmeticProductTypes(), "id", "name");
    case 5:
      return toSubCategories(await getConsumableDeviceCategories(), "deviceCatId", "deviceName");
    case 6:
      return toSubCategories(await getNonConsumableDeviceCategories(), "deviceCatId", "deviceName");
    default:
      return [];
  }
}

/** Where a subcategory goes on the results page. Drugs/supplements filter by therapeutic area; the rest by text. */
function subCategoryHref(parentId: number, sub: SubCategory): string {
  const name = encodeURIComponent(sub.name);
  if (parentId === 1 || parentId === 2) return `/search?categoryId=${parentId}&therapeuticCategory=${name}`;
  return `/search?categoryId=${parentId}&q=${name}`;
}

/**
 * Category nav row for the header. Clicking a category opens a panel with its subcategories (click again to close);
 * Closes on outside click or Escape.
 * The panel is md+ only: on small screens the row scrolls horizontally and each item just navigates.
 */
export default function CategoriesMenu() {
  const [activeId, setActiveId] = useState<number | null>(null);
  const [cache, setCache] = useState<Record<number, SubCategory[]>>({});
  const [loadingId, setLoadingId] = useState<number | null>(null);
  const rootRef = useRef<HTMLUListElement>(null);
  const requested = useRef<Set<number>>(new Set());
  const router = useRouter();

  const close = useCallback(() => setActiveId(null), []);

  useEffect(() => {
    if (activeId === null) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [activeId, close]);

  const activate = (id: number) => {
    setActiveId(id);
    if (requested.current.has(id)) return;
    requested.current.add(id);
    setLoadingId(id);
    fetchSubCategories(id)
      .catch(() => [] as SubCategory[])
      .then((items) => setCache((prev) => ({ ...prev, [id]: items })))
      .finally(() => setLoadingId((prev) => (prev === id ? null : prev)));
  };

  return (
    <ul ref={rootRef} className="flex items-center gap-3" aria-label="Product categories">
      {NAV_CATEGORIES.map((category) => {
        const isOpen = activeId === category.id;
        const subs = cache[category.id];
        return (
          <li key={category.id} className="relative shrink-0">
            <button
              type="button"
              aria-haspopup="true"
              aria-expanded={isOpen}
              onClick={() => {
                // No room for the panel on small screens: go straight to the category's results.
                if (window.innerWidth < 768) {
                  close();
                  router.push(`/search?categoryId=${category.id}`);
                } else if (isOpen) {
                  close();
                } else {
                  activate(category.id);
                }
              }}
              className={`group flex h-11 items-center gap-2.5 rounded-xl pl-2 pr-3 text-sm font-semibold text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                isOpen ? "bg-white/15" : "hover:bg-white/10"
              }`}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg text-white">
                <category.Icon size={16} aria-hidden="true" />
              </span>
              {category.label}
              <ChevronDown
                size={14}
                aria-hidden="true"
                className={`hidden text-white transition-transform md:block ${isOpen ? "rotate-180" : ""}`}
              />
            </button>

            {isOpen && (
              <div className="absolute left-0 top-full z-[60] hidden w-[28rem] overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl md:block">
                <div className="border-b border-gray-100 px-5 py-3">
                  <h3 className="truncate text-sm font-semibold text-gray-900">{category.fullName}</h3>
                </div>
                <div className="max-h-[22rem] overflow-y-auto px-3 py-3">
                  {loadingId === category.id && !subs && <p className="px-2 py-2 text-sm text-gray-400">Loading…</p>}
                  {subs?.length === 0 && <p className="px-2 py-2 text-sm text-gray-400">No subcategories yet</p>}
                  <ul className="grid grid-cols-2 gap-x-2">
                    {subs?.map((sub) => (
                      <li key={sub.id}>
                        <Link
                          href={subCategoryHref(category.id, sub)}
                          onClick={close}
                          className="block truncate rounded-lg px-3 py-2 text-sm text-gray-700 transition-colors hover:bg-primary-50 hover:text-primary-800"
                        >
                          {sub.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
