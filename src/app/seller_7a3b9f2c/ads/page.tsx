"use client";

import { createPortal } from "react-dom";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import { X } from "lucide-react";
import SelectDropdown from "../components/SelectDropdown";
import { getProductList } from "@/src/services/product/ProductService";
import {
  AdCampaign,
  AdCampaignInput,
  AdQuote,
  AdSlotAvailability,
  CampaignStatus,
  DailyStat,
  PageResult,
  adsErrorMessage,
  cancelCampaign,
  createCampaign,
  getCampaign,
  getCampaignStats,
  getQuote,
  getSlots,
  isConflict,
  listCampaigns,
  submitCampaign,
  testPayCampaign,
  updateCampaign,
  uploadAdImage,
} from "@/src/services/seller/sellerAdsService";

const STATUS_FILTERS = ["ALL", "DRAFT", "SUBMITTED", "CHANGES_REQUESTED", "APPROVED", "SCHEDULED", "LIVE", "PAUSED", "EXPIRED", "REJECTED", "CANCELLED"];

const STATUS_STYLE: Record<CampaignStatus, string> = {
  DRAFT: "bg-neutral-100 text-neutral-600",
  SUBMITTED: "bg-amber-100 text-amber-700",
  CHANGES_REQUESTED: "bg-orange-100 text-orange-700",
  APPROVED: "bg-blue-100 text-blue-700",
  SCHEDULED: "bg-indigo-100 text-indigo-700",
  LIVE: "bg-green-100 text-green-700",
  PAUSED: "bg-yellow-100 text-yellow-800",
  EXPIRED: "bg-neutral-200 text-neutral-600",
  REJECTED: "bg-red-100 text-red-700",
  CANCELLED: "bg-red-50 text-red-600",
};

const prettyStatus = (st: string) => st.charAt(0) + st.slice(1).toLowerCase().replace("_", " ");

/** What the seller should understand about each state, and what to do next. */
const STATUS_HELP: Record<CampaignStatus, string> = {
  DRAFT: "Not sent yet. Finish the details and send it for review.",
  SUBMITTED: "Waiting for review by our team.",
  CHANGES_REQUESTED: "Please update the ad as described below and send it again.",
  APPROVED: "Approved. Your slot is held for you until the payment deadline. Pay the total and share the payment reference with us to confirm.",
  SCHEDULED: "Paid and booked. It goes live on the start date.",
  LIVE: "Your ad is showing on the storefront now.",
  PAUSED: "Your ad is paused by our team.",
  EXPIRED: "This ad has finished running.",
  REJECTED: "This request was not accepted.",
  CANCELLED: "This request was cancelled.",
};

const input =
  "h-10 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm focus:border-primary-800 focus:outline-none focus:ring-2 focus:ring-primary-100";
const label = "mb-1 block text-xs font-semibold text-neutral-700";
const btn =
  "rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50";
const btnPay =
  "rounded-lg border border-primary-800 px-3 py-1.5 text-xs font-semibold text-primary-800 hover:bg-primary-50 disabled:opacity-50";
const btnPrimary =
  "rounded-lg bg-primary-800 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-900 disabled:opacity-50";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/gif"];

const money = (n?: number | null) =>
  `₹${(n ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dayOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return dayOf(d);
};
const fmtWhen = (s?: string | null) => (s ? new Date(s).toLocaleString() : "");

/** Images may be stored as site paths (/assets/...) or absolute URLs; both work in <img>. */
function StatusBadge({ status }: { status: CampaignStatus }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_STYLE[status]}`}>
      {status.replace("_", " ")}
    </span>
  );
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-3 py-1.5">
      <dt className="shrink-0 text-neutral-500">{label}</dt>
      <dd className="break-words text-right font-medium text-neutral-900">{value}</dd>
    </div>
  );
}

/** Marks a field the form will not save without. */
function Required() {
  return <span className="text-red-600" aria-hidden="true"> *</span>;
}

const isNotFound = (e: unknown) => (e as { response?: { status?: number } })?.response?.status === 404;

function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Close"
      title="Close"
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 focus:outline-none focus:ring-2 focus:ring-primary-100"
    >
      <X size={18} />
    </button>
  );
}

/** Centered popup over a dimmed page; the page behind does not scroll. Escape closes it when onClose is given; clicking outside does not. */
function Modal({ title, onClose, children, size = "max-w-3xl" }: { title: string; onClose?: () => void; children: React.ReactNode; size?: string }) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && onClose) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);
  // Rendered into <body> so the dimmed backdrop always covers the whole screen, edge to edge.
  return createPortal(
    <div className="fixed left-0 top-0 z-50 flex h-[100dvh] w-screen items-start justify-center overflow-y-auto bg-black/40 p-4 sm:items-center">
      <div role="dialog" aria-modal="true" aria-label={title} className={`relative my-4 w-full ${size} rounded-xl bg-white shadow-2xl`}>
        {children}
      </div>
    </div>,
    document.body
  );
}

interface SellerProduct {
  productId: string;
  productName: string;
  status?: string;
}

interface FormState {
  id: number | null;
  version?: number;
  slotId: number | null;
  title: string;
  subtitle: string;
  badgeText: string;
  buttonText: string;
  imageUrl: string;
  altText: string;
  target: "product" | "link";
  productId: string;
  linkUrl: string;
  openInNewTab: boolean;
  startDate: string;
  endDate: string;
}

const emptyForm = (): FormState => ({
  id: null,
  slotId: null,
  title: "",
  subtitle: "",
  badgeText: "",
  buttonText: "Shop now",
  imageUrl: "",
  altText: "",
  target: "product",
  productId: "",
  linkUrl: "",
  openInNewTab: false,
  startDate: addDays(2),
  endDate: addDays(8),
});

const fromCampaign = (c: AdCampaign): FormState => ({
  id: c.id,
  version: c.version,
  slotId: c.slotId,
  title: c.title,
  subtitle: c.subtitle ?? "",
  badgeText: c.badgeText ?? "",
  buttonText: c.buttonText ?? "",
  imageUrl: c.imageUrl,
  altText: c.altText ?? "",
  target: c.productId ? "product" : "link",
  productId: c.productId ?? "",
  linkUrl: c.linkUrl ?? "",
  openInNewTab: Boolean(c.openInNewTab),
  startDate: c.startDate,
  endDate: c.endDate,
});

export default function SellerAdsPage() {
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(0);
  const [data, setData] = useState<PageResult<AdCampaign> | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [open, setOpen] = useState<AdCampaign | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await listCampaigns(status, page));
      setLoadError(null);
    } catch (e) {
      setLoadError(adsErrorMessage(e, "Could not load your ad requests"));
    } finally {
      setLoading(false);
    }
  }, [status, page]);
  useEffect(() => {
    void load();
  }, [load]);

  const openCampaign = async (id: number) => {
    try {
      setOpen(await getCampaign(id));
      setForm(null);
    } catch (e) {
      toast.error(adsErrorMessage(e, "Could not open this request"));
    }
  };

  const [paying, setPaying] = useState<number | null>(null);
  const payFromList = async (id: number) => {
    setPaying(id);
    try {
      await testPayCampaign(id);
      toast.success("Payment done");
      await load();
    } catch (e) {
      // Switched off on this server: the popup explains how to pay.
      if (isNotFound(e)) await openCampaign(id);
      else toast.error(adsErrorMessage(e, "Payment failed"));
    } finally {
      setPaying(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-neutral-900">Promote your products</h1>
          <p className="text-sm text-neutral-600">
            Book a spot on the storefront home page. We review every ad, and you pay once it is approved.
          </p>
        </div>
        <button
          className={btnPrimary}
          onClick={() => {
            setOpen(null);
            setForm(emptyForm());
          }}
        >
          New ad request
        </button>
      </div>

      {form && (
        <Modal title="Ad request">
        <RequestForm
          key={form.id ?? "new"}
          initial={form}
          onClose={() => setForm(null)}
          onSaved={async (saved) => {
            setForm(null);
            setOpen(saved);
            await load();
          }}
        />
        </Modal>
      )}

      {open && !form && (
        <Modal title="Ad request details" onClose={() => setOpen(null)} size="max-w-[34rem]">
        <CampaignDetail
          campaign={open}
          onClose={() => setOpen(null)}
          onEdit={() => setForm(fromCampaign(open))}
          onChanged={async (c) => {
            setOpen(c);
            await load();
          }}
        />
        </Modal>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-neutral-200 bg-white p-3">
        <span className="text-xs font-semibold text-neutral-700">Status</span>
        <SelectDropdown
          label="Filter by status"
          widthClass="w-56"
          value={status}
          options={STATUS_FILTERS.map((st) => ({ value: st, label: st === "ALL" ? "All statuses" : prettyStatus(st) }))}
          onChange={(v) => {
            setStatus(v);
            setPage(0);
          }}
        />
      </div>

      {loadError && (
        <div role="alert" className="flex items-center justify-between rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{loadError}</span>
          <button className={btn} onClick={() => void load()}>
            Retry
          </button>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
            <tr>
              <th className="px-4 py-3">Ad</th>
              <th className="px-4 py-3">Slot / dates</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {loading && !data && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-neutral-500">
                  Loading...
                </td>
              </tr>
            )}
            {data?.content.map((c) => (
              <tr key={c.id} className="hover:bg-neutral-50">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={c.imageUrl} alt="" className="h-10 w-16 rounded bg-neutral-100 object-cover" />
                    <span className="font-semibold text-neutral-900">{c.title}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-xs text-neutral-600">
                  {c.slotName}
                  <p>
                    {c.startDate} → {c.endDate} ({c.days} days)
                  </p>
                </td>
                <td className="px-4 py-3 text-right">{money(c.totalAmount)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={c.status} />
                  {c.paymentStatus === "PAID" && (
                    <p className="mt-1">
                      <span className="whitespace-nowrap rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold uppercase text-green-700">Payment done</span>
                    </p>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    {c.status === "APPROVED" && (
                      <button className={btnPay} disabled={paying !== null} onClick={() => void payFromList(c.id)}>
                        Pay now
                      </button>
                    )}
                    <button className={btn} onClick={() => void openCampaign(c.id)}>
                      Open
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {data && data.content.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-neutral-500">
                  {status === "ALL" ? "You have no ad requests yet. Click “New ad request” to start." : "No requests with this status."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {data && data.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-neutral-100 px-4 py-3 text-xs text-neutral-600">
            <span>{data.total} requests</span>
            <div className="flex items-center gap-2">
              <button className={btn} disabled={page === 0} onClick={() => setPage(page - 1)}>
                Prev
              </button>
              <span>
                Page {page + 1} of {data.totalPages}
              </span>
              <button className={btn} disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)}>
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ detail

function CampaignDetail({
  campaign,
  onClose,
  onEdit,
  onChanged,
}: {
  campaign: AdCampaign;
  onClose: () => void;
  onEdit: () => void;
  onChanged: (c: AdCampaign) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [stats, setStats] = useState<DailyStat[] | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [showHowToPay, setShowHowToPay] = useState(false);
  const [tab, setTab] = useState<"details" | "performance" | "history">("details");
  const editable = campaign.status === "DRAFT" || campaign.status === "CHANGES_REQUESTED";
  const cancellable = !["EXPIRED", "REJECTED", "CANCELLED"].includes(campaign.status);
  const showStats = ["LIVE", "PAUSED", "EXPIRED", "SCHEDULED"].includes(campaign.status);

  useEffect(() => {
    let cancelled = false;
    setStats(null);
    if (showStats) {
      getCampaignStats(campaign.id)
        .then((s) => !cancelled && setStats(s))
        .catch(() => !cancelled && setStats([]));
    }
    return () => {
      cancelled = true;
    };
  }, [campaign.id, campaign.status, showStats]);

  const run = async (fn: () => Promise<AdCampaign>, done: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const c = await fn();
      toast.success(done);
      await onChanged(c);
    } catch (e) {
      toast.error(adsErrorMessage(e, "That did not work"));
    } finally {
      setBusy(false);
    }
  };

  const payNow = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const paid = await testPayCampaign(campaign.id);
      toast.success("Payment done");
      await onChanged(paid);
    } catch (e) {
      if (isNotFound(e)) setShowHowToPay(true);
      else toast.error(adsErrorMessage(e, "Payment failed"));
    } finally {
      setBusy(false);
    }
  };

  const totals = useMemo(() => {
    const list = stats ?? [];
    const impressions = list.reduce((n, d) => n + d.impressions, 0);
    const clicks = list.reduce((n, d) => n + d.clicks, 0);
    return { impressions, clicks, ctr: impressions ? ((clicks / impressions) * 100).toFixed(2) : "-" };
  }, [stats]);

  const tabs: { key: "details" | "performance" | "history"; label: string }[] = [
    { key: "details", label: "Details" },
    ...(showStats ? [{ key: "performance" as const, label: "Performance" }] : []),
    ...(campaign.events && campaign.events.length > 0 ? [{ key: "history" as const, label: "History" }] : []),
  ];

  return (
    <div className="text-[13px]">
      {/* Header: thumbnail, title, status, one-line summary */}
      <div className="flex items-start gap-3 p-4 pb-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={campaign.imageUrl} alt={campaign.altText ?? ""} className="h-14 w-14 shrink-0 rounded-lg border border-neutral-200 bg-neutral-50 object-cover" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-bold text-neutral-900">
            {campaign.title} <StatusBadge status={campaign.status} />
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            {campaign.slotName} · {campaign.startDate} → {campaign.endDate} ({campaign.days} days)
          </p>
        </div>
        <CloseButton onClick={onClose} />
      </div>

      {/* What it means + anything the seller must act on */}
      <div className="space-y-2 px-4">
        <p className="rounded-lg bg-primary-50 px-3 py-2 text-xs text-primary-900">{STATUS_HELP[campaign.status]}</p>
        {campaign.adminNote && (
          <p className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs text-amber-800">Message from our team: {campaign.adminNote}</p>
        )}
        {campaign.rejectionReason && (
          <p className="rounded-lg bg-red-50 px-3 py-1.5 text-xs text-red-700">Reason: {campaign.rejectionReason}</p>
        )}
        {campaign.status === "APPROVED" && (
          <div className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p>
                Pay {money(campaign.totalAmount)}
                {campaign.holdExpiresAt && (
                  <>
                    {" "}before <b>{fmtWhen(campaign.holdExpiresAt)}</b>. After that the slot is released to others
                  </>
                )}
                .
              </p>
              <button type="button" className={btnPay} disabled={busy} onClick={() => void payNow()}>
                Pay now
              </button>
            </div>
            {/* ponytail: no online checkout yet - swap testPayCampaign for the gateway when there is one. */}
            {showHowToPay &&
              (campaign.totalAmount > 0 ? (
                <ol className="mt-2 list-decimal space-y-1 pl-4">
                  <li>Online payment is not available yet. Pay {money(campaign.totalAmount)} to TiaMeds by bank transfer or UPI.</li>
                  <li>Send TiaMeds the payment reference (UTR) number.</li>
                  <li>Once TiaMeds records it, this ad shows Payment done.</li>
                </ol>
              ) : (
                <p className="mt-2">There is nothing to pay for this ad. TiaMeds still has to confirm it before it is scheduled.</p>
              ))}
          </div>
        )}
        {campaign.refundAmount != null && campaign.refundAmount > 0 && (
          <p className="rounded-lg bg-neutral-50 px-3 py-1.5 text-xs text-neutral-700">
            Refund of {money(campaign.refundAmount)}: {campaign.refundSettledAt ? `paid on ${fmtWhen(campaign.refundSettledAt)}` : "being processed"}.
          </p>
        )}
      </div>

      {/* Key numbers at a glance */}
      <div className="mx-4 mt-3 grid grid-cols-3 divide-x divide-neutral-100 rounded-lg border border-neutral-200">
        {[
          { k: "Total", v: money(campaign.totalAmount), strong: true },
          { k: "Payment", v: campaign.paymentStatus === "PAID" ? "Payment done" : campaign.paymentStatus.replace("_", " "), done: campaign.paymentStatus === "PAID" },
          { k: "Duration", v: `${campaign.days} days` },
        ].map((x) => (
          <div key={x.k} className="px-3 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500">{x.k}</p>
            <p className={`mt-0.5 ${x.strong ? "text-sm font-bold text-primary-900" : `text-[13px] font-semibold ${x.done ? "text-green-700" : "text-neutral-900"}`}`}>{x.v}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="mt-3 flex gap-4 border-b border-neutral-200 px-4" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`-mb-px border-b-2 pb-2 text-xs font-semibold ${tab === t.key ? "border-primary-800 text-primary-900" : "border-transparent text-neutral-500 hover:text-neutral-800"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="min-h-[9rem] px-4 py-3">
        {tab === "details" && (
          <dl className="divide-y divide-neutral-100 rounded-lg border border-neutral-100 text-xs">
            <DetailRow label="Price per day" value={money(campaign.pricePerDay)} />
            <DetailRow label={`Amount (${campaign.days} days)`} value={money(campaign.amount)} />
            <DetailRow label={`GST ${campaign.gstPercent}%`} value={money(campaign.gstAmount)} />
            <DetailRow label="Total" value={<b>{money(campaign.totalAmount)}</b>} />
            {campaign.paymentReference && <DetailRow label="Payment reference" value={campaign.paymentReference} />}
            {campaign.subtitle && <DetailRow label="Subtitle" value={campaign.subtitle} />}
            {campaign.badgeText && <DetailRow label="Badge" value={campaign.badgeText} />}
            <DetailRow label="Button" value={campaign.buttonText || "-"} />
          </dl>
        )}

        {tab === "performance" &&
          (stats === null ? (
            <p className="text-xs text-neutral-500">Loading...</p>
          ) : stats.length === 0 ? (
            <p className="text-xs text-neutral-500">No views yet. Numbers appear once your ad starts running.</p>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { k: "Views", v: totals.impressions },
                  { k: "Clicks", v: totals.clicks },
                  { k: "Click-through", v: `${totals.ctr}%` },
                ].map((x) => (
                  <div key={x.k} className="rounded-lg bg-neutral-50 px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500">{x.k}</p>
                    <p className="text-sm font-bold text-neutral-900">{x.v}</p>
                  </div>
                ))}
              </div>
              <div className="mt-2 max-h-36 overflow-y-auto rounded-lg border border-neutral-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-neutral-50 text-neutral-500">
                    <tr>
                      <th className="px-3 py-1.5">Day</th>
                      <th className="px-3 py-1.5 text-right">Views</th>
                      <th className="px-3 py-1.5 text-right">Clicks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {stats.map((d) => (
                      <tr key={d.date}>
                        <td className="px-3 py-1">{d.date}</td>
                        <td className="px-3 py-1 text-right">{d.impressions}</td>
                        <td className="px-3 py-1 text-right">{d.clicks}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ))}

        {tab === "history" && (
          <ol className="max-h-56 space-y-2 overflow-y-auto border-l-2 border-primary-100 pl-3">
            {campaign.events?.map((e, i) => (
              <li key={i} className="text-xs text-neutral-600">
                <span className="font-semibold text-neutral-800">{e.toStatus?.replace("_", " ") ?? "Updated"}</span>
                {e.note ? ` · ${e.note}` : ""}
                <div className="text-neutral-400">{fmtWhen(e.at)}</div>
              </li>
            ))}
          </ol>
        )}
      </div>

      {/* Actions */}
      {(editable || cancellable) && (
        <div className="rounded-b-xl border-t border-neutral-200 bg-neutral-50 px-4 py-3">
          {confirmCancel ? (
            <div>
              <p className="text-xs text-red-800">
                {campaign.paymentStatus === "PAID"
                  ? "Cancel this paid ad? Days that have not run yet will be refunded. This cannot be undone."
                  : "Cancel this ad request? This cannot be undone."}
              </p>
              <div className="mt-2 flex gap-2">
                <button
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                  disabled={busy}
                  onClick={() => void run(() => cancelCampaign(campaign.id), "Request cancelled")}
                >
                  Yes, cancel it
                </button>
                <button className={btn} disabled={busy} onClick={() => setConfirmCancel(false)}>
                  Keep it
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                {editable && (
                  <>
                    <button className={btn} disabled={busy} onClick={onEdit}>
                      Edit
                    </button>
                    <button className={btnPrimary} disabled={busy} onClick={() => void run(() => submitCampaign(campaign.id), "Sent for review")}>
                      Send for review
                    </button>
                  </>
                )}
              </div>
              {cancellable && (
                <button
                  className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                  disabled={busy}
                  onClick={() => setConfirmCancel(true)}
                >
                  Cancel request
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ form

function RequestForm({
  initial,
  onClose,
  onSaved,
}: {
  initial: FormState;
  onClose: () => void;
  onSaved: (c: AdCampaign) => Promise<void>;
}) {
  const [f, setF] = useState<FormState>(initial);
  const [slots, setSlots] = useState<AdSlotAvailability[]>([]);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [products, setProducts] = useState<SellerProduct[]>([]);
  const [quote, setQuote] = useState<AdQuote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  // Shown inside the popup as well as a toast, so a problem is never missed.
  const [error, setError] = useState<string | null>(null);
  const notifyError = useCallback((message: string) => {
    setError(message);
    toast.error(message);
  }, []);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setError(null);
    setF((s) => ({ ...s, [k]: v }));
  };
  const dirty = f.title !== initial.title || f.imageUrl !== initial.imageUrl || f.subtitle !== initial.subtitle;
  const requestClose = useCallback(() => {
    if (dirty && !window.confirm("Discard your changes?")) return;
    onClose();
  }, [dirty, onClose]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") requestClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [requestClose]);
  const rangeValid = Boolean(f.startDate && f.endDate && f.endDate >= f.startDate);

  // Slot availability for the chosen dates (re-checked whenever the dates change; stale answers are dropped).
  useEffect(() => {
    if (!rangeValid) {
      setSlots([]);
      return;
    }
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      getSlots(f.startDate, f.endDate, ctl.signal)
        .then((s) => {
          setSlots(s);
          setSlotsError(null);
        })
        .catch((e) => {
          if (!ctl.signal.aborted) setSlotsError(adsErrorMessage(e, "Could not load slots"));
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [f.startDate, f.endDate, rangeValid]);

  // The exact price comes from the server so GST and rounding always match what will be billed.
  useEffect(() => {
    setQuote(null);
    if (!f.slotId || !rangeValid) return;
    const ctl = new AbortController();
    setQuoting(true);
    const timer = setTimeout(() => {
      getQuote(f.slotId as number, f.startDate, f.endDate, ctl.signal)
        .then(setQuote)
        .catch((e) => {
          if (!ctl.signal.aborted) notifyError(adsErrorMessage(e, "Could not get a price"));
        })
        .finally(() => !ctl.signal.aborted && setQuoting(false));
    }, 250);
    return () => {
      clearTimeout(timer);
      ctl.abort();
      setQuoting(false);
    };
  }, [f.slotId, f.startDate, f.endDate, rangeValid, notifyError]);

  // Only the seller's own live products can be promoted.
  useEffect(() => {
    getProductList()
      .then((list: SellerProduct[]) =>
        setProducts(
          (Array.isArray(list) ? list : []).filter((p) => p?.productId && (!p.status || p.status === "PUBLISHED"))
        )
      )
      .catch(() => setProducts([]));
  }, []);

  const onFile = async (file?: File) => {
    if (!file) return;
    if (!ACCEPTED.includes(file.type)) return notifyError("Use a JPG, PNG, WebP or GIF image");
    if (file.size > MAX_IMAGE_BYTES) return notifyError("The image must be 5 MB or smaller");
    setUploading(true);
    try {
      set("imageUrl", await uploadAdImage(file));
      toast.success("Image uploaded");
    } catch (e) {
      notifyError(adsErrorMessage(e, "Upload failed"));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const problem = (): string | null => {
    if (!f.title.trim()) return "Add a title";
    if (!f.imageUrl) return "Upload an image";
    if (!f.slotId) return "Choose a slot";
    if (!rangeValid) return "Choose valid dates";
    if (f.target === "product" && !f.productId) return "Choose the product to promote";
    if (f.target === "link" && !f.linkUrl.trim()) return "Enter the link the ad should open";
    if (quote && !quote.available) return quote.reason ?? "This slot is not available for those dates";
    return null;
  };

  const save = async (submit: boolean) => {
    if (saving) return;
    const issue = problem();
    if (issue) return notifyError(issue);
    const body: AdCampaignInput = {
      slotId: f.slotId as number,
      title: f.title.trim(),
      subtitle: f.subtitle.trim() || undefined,
      badgeText: f.badgeText.trim() || undefined,
      buttonText: f.buttonText.trim() || undefined,
      imageUrl: f.imageUrl,
      altText: f.altText.trim() || undefined,
      productId: f.target === "product" ? f.productId : undefined,
      linkUrl: f.target === "link" ? f.linkUrl.trim() : undefined,
      openInNewTab: f.openInNewTab,
      startDate: f.startDate,
      endDate: f.endDate,
      submit,
      version: f.version,
    };
    setSaving(true);
    try {
      const saved = f.id === null ? await createCampaign(body) : await updateCampaign(f.id, body);
      toast.success(submit ? "Sent for review" : "Draft saved");
      await onSaved(saved);
    } catch (e) {
      notifyError(
        isConflict(e) && f.id !== null
          ? "This request was changed elsewhere. Close it, reopen it and try again."
          : adsErrorMessage(e, "Could not save")
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-neutral-900">{f.id === null ? "New ad request" : "Edit ad request"}</h2>
        <CloseButton onClick={requestClose} />
      </div>
      <p className="text-xs text-neutral-500">
        Fields marked<Required /> are required.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="ad-start">
            Start date
            <Required />
          </label>
          <input id="ad-start" required type="date" min={addDays(0)} className={input} value={f.startDate} onChange={(e) => set("startDate", e.target.value)} />
        </div>
        <div>
          <label className={label} htmlFor="ad-end">
            End date (included)
            <Required />
          </label>
          <input id="ad-end" required type="date" min={f.startDate || addDays(0)} className={input} value={f.endDate} onChange={(e) => set("endDate", e.target.value)} />
        </div>
      </div>
      {!rangeValid && <p className="text-xs text-red-600">The end date must be on or after the start date.</p>}

      <div>
        <p className={label}>
          Choose a slot
          <Required />
        </p>
        {slotsError && <p className="text-xs text-red-600">{slotsError}</p>}
        {rangeValid && slots.length === 0 && !slotsError && <p className="text-xs text-neutral-500">No slots are open for booking right now.</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          {slots.map((s) => {
            const selected = f.slotId === s.slot.id;
            return (
              <button
                type="button"
                key={s.slot.id}
                disabled={!s.available && !selected}
                onClick={() => set("slotId", s.slot.id)}
                aria-pressed={selected}
                className={`rounded-xl border p-3 text-left text-sm ${
                  selected ? "border-primary-800 ring-2 ring-primary-100" : "border-neutral-200"
                } ${!s.available ? "opacity-60" : "hover:border-primary-800"}`}
              >
                <p className="font-semibold text-neutral-900">
                  {s.slot.name} <span className="text-[10px] font-bold uppercase text-neutral-500">{s.slot.tier}</span>
                </p>
                {s.slot.description && <p className="text-xs text-neutral-600">{s.slot.description}</p>}
                <p className="mt-1 text-xs text-neutral-700">
                  {money(s.slot.pricePerDay)} / day · {s.slot.minDays}–{s.slot.maxDays} days
                </p>
                <p className={`text-xs ${s.available ? "text-green-700" : "text-red-600"}`}>
                  {s.available ? `Available (${s.freeCapacity} left)` : s.reason ?? "Not available"}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-lg bg-neutral-50 px-3 py-2 text-sm">
        {quoting ? (
          "Calculating price..."
        ) : quote ? (
          quote.available ? (
            <>
              {quote.days} days × {money(quote.pricePerDay)} = {money(quote.amount)} + GST {quote.gstPercent}% ({money(quote.gstAmount)}) ={" "}
              <b>{money(quote.totalAmount)}</b>
            </>
          ) : (
            <span className="text-red-600">{quote.reason}</span>
          )
        ) : (
          "Choose a slot and dates to see the price."
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={label} htmlFor="ad-title">
            Title
            <Required />
          </label>
          <input id="ad-title" required maxLength={120} className={input} value={f.title} onChange={(e) => set("title", e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className={label} htmlFor="ad-sub">
            Subtitle (optional)
          </label>
          <input id="ad-sub" maxLength={255} className={input} value={f.subtitle} onChange={(e) => set("subtitle", e.target.value)} />
        </div>
        <div>
          <label className={label} htmlFor="ad-badge">
            Badge (optional, e.g. New)
          </label>
          <input id="ad-badge" maxLength={40} className={input} value={f.badgeText} onChange={(e) => set("badgeText", e.target.value)} />
        </div>
        <div>
          <label className={label} htmlFor="ad-btn">
            Button text
          </label>
          <input id="ad-btn" maxLength={40} className={input} value={f.buttonText} onChange={(e) => set("buttonText", e.target.value)} />
        </div>
      </div>

      <div>
        <p className={label}>
          Image
          <Required />
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <input ref={fileRef} type="file" accept={ACCEPTED.join(",")} className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
          <button type="button" className={btn} disabled={uploading} onClick={() => fileRef.current?.click()}>
            {uploading ? "Uploading..." : f.imageUrl ? "Replace image" : "Upload image"}
          </button>
          <span className="text-xs text-neutral-500">Wide banner, at least 200×80 px, up to 5 MB. Do not put important text near the edges.</span>
        </div>
        {f.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={f.imageUrl} alt={f.altText} className="mt-2 h-32 rounded-lg bg-neutral-100 object-cover" />
        )}
        <div className="mt-2">
          <label className={label} htmlFor="ad-alt">
            Image description (for screen readers)
          </label>
          <input id="ad-alt" maxLength={255} className={input} value={f.altText} onChange={(e) => set("altText", e.target.value)} />
        </div>
      </div>

      <div>
        <p className={label}>
          When someone clicks the ad
          <Required />
        </p>
        <div className="mb-2 flex gap-4 text-sm">
          <label className="flex items-center gap-1.5">
            <input type="radio" checked={f.target === "product"} onChange={() => set("target", "product")} /> Open one of my products
          </label>
          <label className="flex items-center gap-1.5">
            <input type="radio" checked={f.target === "link"} onChange={() => set("target", "link")} /> Open a link
          </label>
        </div>
        {f.target === "product" ? (
          <SelectDropdown
            fullWidth
            label="Product"
            placeholder="Select a published product"
            value={f.productId}
            options={products.map((p) => ({ value: p.productId, label: p.productName }))}
            onChange={(v) => set("productId", v)}
          />
        ) : (
          <input className={input} placeholder="https://… or /search?q=…" maxLength={1000} value={f.linkUrl} onChange={(e) => set("linkUrl", e.target.value)} aria-label="Link" />
        )}
      </div>

      <p className="text-xs text-neutral-500">
        Once your request is approved the ad can no longer be edited. To change it later, cancel it and create a new request.
      </p>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="sticky bottom-0 -mx-5 -mb-5 flex flex-wrap justify-end gap-2 rounded-b-2xl border-t border-neutral-200 bg-white px-5 py-3">
        <button className={btn} disabled={saving} onClick={() => void save(false)}>
          Save as draft
        </button>
        <button className={btnPrimary} disabled={saving || uploading || quoting} onClick={() => void save(true)}>
          {saving ? "Saving..." : "Send for review"}
        </button>
      </div>
    </div>
  );
}
