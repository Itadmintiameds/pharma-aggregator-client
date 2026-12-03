"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ExternalLink, X } from "lucide-react";
import { getProductById } from "@/src/services/buyer/buyerProductService";
import type { BuyerProduct } from "@/src/types/buyer/product";
import { resolveProductAvailability } from "@/src/utils/cartAvailability";
import { returnPolicyLabel } from "@/src/utils/returnPolicy";
import { formatMoney } from "@/src/utils/dashboardFormat";
import { PLACEHOLDER_IMAGE } from "./cardUi";

export interface PreviewRow {
  label: string;
  value: ReactNode;
}

interface ProductPreviewModalProps {
  productId?: string;
  /** Shown as the title while loading, and when the live product is no longer available. */
  productName?: string;
  /** What this order / return line was: quantity, price paid, batch ... Shown above the live product details. */
  lineTitle?: string;
  lineRows?: PreviewRow[];
  /** Seller dashboards: the product is the viewer's own, so "Sold by" is left out. */
  hideSeller?: boolean;
  /** Where "View full product page" goes. Defaults to the buyer storefront page; sellers pass their own product view. */
  fullPageHref?: string;
  onClose: () => void;
}

/** Longer descriptions are clamped to a few lines with a "Read more" toggle, instead of a second scrollbar. */
const LONG_DESCRIPTION = 260;

function Fact({ label, value, emphasis = false }: { label: string; value?: ReactNode; emphasis?: boolean }) {
  if (value == null || value === "") return null;
  return (
    <div className="rounded-xl border border-neutral-200 bg-white px-4 py-3">
      <dt className="text-[11px] font-medium uppercase tracking-wide text-neutral-500">{label}</dt>
      <dd className={`mt-1 font-semibold ${emphasis ? "text-lg text-primary-900" : "text-sm text-neutral-900"}`}>{value}</dd>
    </div>
  );
}

const IMG_FALLBACK = (e: React.SyntheticEvent<HTMLImageElement>) => {
  e.currentTarget.onerror = null;
  e.currentTarget.src = PLACEHOLDER_IMAGE;
};

/**
 * A centered popup with a product's details, opened from an order, return or quote line. The live product is fetched
 * when it opens (so the user sees today's description, images and policy); the line's own facts (what was paid, how
 * many) come from the caller. One scroll area; the header stays put and the image column stays in view while the
 * details scroll. Closed with the X (or Escape for keyboard users); a click outside the popup does not close it.
 */
export default function ProductPreviewModal({
  productId,
  productName,
  lineTitle = "In your order",
  lineRows = [],
  hideSeller = false,
  fullPageHref,
  onClose,
}: ProductPreviewModalProps) {
  // undefined = loading, null = not available (gone, unpublished or the request failed).
  const [product, setProduct] = useState<BuyerProduct | null | undefined>(productId ? undefined : null);
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!productId) return;
    let cancelled = false;
    getProductById(productId)
      .then((result) => !cancelled && setProduct(result ?? null))
      .catch(() => !cancelled && setProduct(null));
    return () => {
      cancelled = true;
    };
  }, [productId]);

  // Held in a ref so a parent re-render (new inline onClose) does not re-run the effect below and steal focus again.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCloseRef.current();
    window.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const images = (product?.productImages ?? []).map((img) => img.productImage).filter((src): src is string => !!src);
  const gallery = images.length > 0 ? images.slice(0, 6) : [PLACEHOLDER_IMAGE];
  const current = gallery[Math.min(selected, gallery.length - 1)];
  const availability = product ? resolveProductAvailability(product) : undefined;
  const pricing = availability?.pricing;
  const listedPrice = pricing?.sellingPrice ?? pricing?.mrp;
  const title = product?.productName ?? productName ?? "Product details";
  const description = product?.productDescription?.trim();
  const longDescription = !!description && description.length > LONG_DESCRIPTION;

  // The popup is only ever opened by a click, but guard the server render anyway (no document there).
  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-preview-title"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-neutral-900/55 p-4 backdrop-blur-[2px]"
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/5">
        {/* Header: stays fixed while the body scrolls. */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-neutral-200 px-6 py-4">
          <div className="min-w-0">
            {product?.manufacturerName && (
              <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                {product.manufacturerName}
              </p>
            )}
            <h2 id="product-preview-title" className="mt-0.5 text-xl font-semibold leading-snug text-neutral-900">
              {title}
            </h2>
            {product && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    availability?.unavailable ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"
                  }`}
                >
                  {availability?.unavailable ? "Out of stock" : "In stock"}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    product.returnable === false ? "bg-neutral-100 text-neutral-600" : "bg-blue-50 text-blue-700"
                  }`}
                >
                  {returnPolicyLabel(product.returnable, product.returnPeriodDays)}
                </span>
              </div>
            )}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-primary-800"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body: the only scroll area. */}
        <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">
          {product === undefined ? (
            <div className="grid animate-pulse gap-8 p-6 md:grid-cols-[340px_1fr]" aria-label="Loading product">
              <div className="aspect-square rounded-2xl bg-neutral-100" />
              <div className="space-y-4">
                <div className="h-28 rounded-xl bg-neutral-100" />
                <div className="grid grid-cols-3 gap-3">
                  <div className="h-16 rounded-xl bg-neutral-100" />
                  <div className="h-16 rounded-xl bg-neutral-100" />
                  <div className="h-16 rounded-xl bg-neutral-100" />
                </div>
                <div className="h-24 rounded-xl bg-neutral-100" />
              </div>
            </div>
          ) : (
            <div className="grid gap-8 p-6 md:grid-cols-[340px_1fr]">
              {/* Image column: stays in view on desktop while the details scroll. */}
              <div className="self-start md:sticky md:top-0">
                <div className="flex aspect-square items-center justify-center overflow-hidden rounded-2xl border border-neutral-200 bg-white p-5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={current} alt={title} className="h-full w-full object-contain" onError={IMG_FALLBACK} />
                </div>
                {gallery.length > 1 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {gallery.map((src, index) => (
                      <button
                        key={`${src}-${index}`}
                        type="button"
                        onClick={() => setSelected(index)}
                        aria-label={`Show image ${index + 1}`}
                        aria-current={index === selected}
                        className={`h-14 w-14 overflow-hidden rounded-lg border bg-white p-1 transition-colors ${
                          index === selected
                            ? "border-primary-600 ring-2 ring-primary-200"
                            : "border-neutral-200 hover:border-neutral-400"
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={src} alt="" className="h-full w-full object-contain" onError={IMG_FALLBACK} />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="min-w-0 space-y-6">
                {lineRows.length > 0 && (
                  <section className="overflow-hidden rounded-xl border border-primary-100 bg-primary-50/40">
                    <h3 className="border-b border-primary-100 bg-primary-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-primary-800">
                      {lineTitle}
                    </h3>
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 p-4 sm:grid-cols-3">
                      {lineRows.map((row) => (
                        <div key={row.label} className="min-w-0">
                          <dt className="text-[11px] font-medium uppercase tracking-wide text-neutral-500">{row.label}</dt>
                          <dd className="mt-0.5 break-words text-sm font-semibold text-neutral-900">{row.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                )}

                {product === null ? (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                    This product&apos;s live details aren&apos;t available right now - it may have been unlisted by the seller.
                  </p>
                ) : (
                  <>
                    <section aria-label="Product facts">
                      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        <Fact
                          label="Current price"
                          emphasis
                          value={listedPrice != null ? `${formatMoney(listedPrice)} / unit` : undefined}
                        />
                        {!hideSeller && <Fact label="Sold by" value={product.sellerName} />}
                        <Fact label="GST" value={product.gstPercentage != null ? `${product.gstPercentage}%` : undefined} />
                        <Fact label="HSN code" value={product.hsnCode} />
                      </dl>
                    </section>

                    {description && (
                      <section>
                        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                          About this product
                        </h3>
                        <p
                          className={`mt-2 whitespace-pre-wrap text-sm leading-6 text-neutral-700 ${
                            longDescription && !expanded ? "line-clamp-6" : ""
                          }`}
                        >
                          {description}
                        </p>
                        {longDescription && (
                          <button
                            type="button"
                            onClick={() => setExpanded((v) => !v)}
                            aria-expanded={expanded}
                            className="mt-1.5 text-sm font-semibold text-primary-800 hover:underline"
                          >
                            {expanded ? "Show less" : "Read more"}
                          </button>
                        )}
                      </section>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {productId && product && (
          <div className="flex shrink-0 justify-end border-t border-neutral-200 bg-neutral-50/70 px-6 py-3">
            <Link
              href={fullPageHref ?? `/product/${encodeURIComponent(productId)}`}
              className="inline-flex items-center gap-1.5 rounded-lg border-[1.5px] border-primary-900 bg-white px-4 py-1.5 text-sm font-semibold text-primary-900 transition-colors hover:bg-primary-50"
            >
              View full product page <ExternalLink size={14} aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
