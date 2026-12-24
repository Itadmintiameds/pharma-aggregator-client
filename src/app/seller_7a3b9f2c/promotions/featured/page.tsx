"use client";

import { useState } from "react";
import { toast } from "react-toastify";
import { btn, btnDanger, btnPrimary, input, money, PageTitle, Pager, Panel, Status, Table, useLoad } from "../ui";
import { isoDay, publishedProducts, seller } from "@/src/services/seller/sellerPromotionService";
import PaymentNote from "../PaymentNote";

interface Plan {
  code: string;
  name: string;
  description: string | null;
  maxProducts: number;
  durationDays: number;
  price: number;
}

interface Purchase {
  paidAt: string | null;
  purchaseId: number;
  planName: string;
  feeAmount: number;
  startDate: string;
  endDate: string;
  status: string;
  productIds: string[];
  paymentDueAt: string | null;
}

interface Stat {
  itemKey: string;
  impressions: number;
  clicks: number;
}

export default function SellerFeatured() {
  const [page, setPage] = useState(0);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [start, setStart] = useState(() => isoDay(1));
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const plans = useLoad(() => seller.get<Plan[]>("/seller-featured/plans"), "plans");
  const products = useLoad(publishedProducts, "products");
  const purchases = useLoad(
    () => seller.get<{ content: Purchase[]; total: number; totalPages: number }>(`/seller-featured/purchases?page=${page}&size=10`),
    String(page)
  );
  const stats = useLoad(() => seller.get<Stat[]>(`/seller-promotions/stats?type=FEATURED_PRODUCT&from=${isoDay(-30)}&to=${isoDay()}`), "stats");
  const nameOf = (id: string) => products.data?.find((p) => p.productId === id)?.productName ?? id;

  const choose = (next: Plan) => {
    setPlan(next);
    setSelected((ids) => ids.slice(0, next.maxProducts));
    setAgreed(false);
  };

  const submit = async () => {
    if (!plan) return;
    setBusy(true);
    try {
      await seller.post("/seller-featured/purchases", { planCode: plan.code, startDate: start, productIds: selected });
      toast.success("Purchase created. Complete the payment to activate it.");
      setPlan(null);
      setSelected([]);
      setAgreed(false);
      setPage(0);
      purchases.reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (p: Purchase) => {
    if (!window.confirm(`Cancel purchase #${p.purchaseId}?`)) return;
    try {
      await seller.post(`/seller-featured/purchases/${p.purchaseId}/cancel`);
      toast.success("Purchase cancelled");
      purchases.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <>
      <PageTitle title="Featured Products" subtitle="Buy a plan to show your products in the Featured Products section." />
      <Panel title="Choose a plan">
        {plans.error ? (
          <p className="text-sm text-red-700">{plans.error}</p>
        ) : !plans.data ? (
          <p className="text-sm text-gray-500">Loading...</p>
        ) : plans.data.length === 0 ? (
          <p className="text-sm text-gray-500">No plans are on sale right now.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            {plans.data.map((p) => (
              <button
                key={p.code}
                type="button"
                aria-pressed={plan?.code === p.code}
                onClick={() => choose(p)}
                className={`rounded-xl border p-3 text-left ${plan?.code === p.code ? "border-primary-800 bg-primary-50" : "border-gray-200"}`}
              >
                <p className="font-semibold text-gray-900">{p.name}</p>
                <p className="text-xs text-gray-500">{p.description ?? `Up to ${p.maxProducts} products`}</p>
                <p className="mt-1 text-xs text-gray-500">{p.durationDays} days, up to {p.maxProducts} products</p>
                <p className="mt-1 text-lg font-bold text-primary-800">{money(p.price)}</p>
                <p className="text-[11px] text-gray-400">plus GST</p>
              </button>
            ))}
          </div>
        )}
      </Panel>
      {plan && (
        <Panel title={`Select products (${selected.length} of ${plan.maxProducts})`} actions={<button type="button" className={btn} onClick={() => setPlan(null)}>Close</button>}>
          {products.error ? (
            <p className="text-sm text-red-700">{products.error}</p>
          ) : !products.data ? (
            <p className="text-sm text-gray-500">Loading your products...</p>
          ) : products.data.length === 0 ? (
            <p className="text-sm text-gray-500">You have no published products yet.</p>
          ) : (
            <div className="grid max-h-64 gap-1 overflow-y-auto sm:grid-cols-2">
              {products.data.map((p) => {
                const checked = selected.includes(p.productId);
                return (
                  <label key={p.productId} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!checked && selected.length >= plan.maxProducts}
                      onChange={() => setSelected((ids) => (checked ? ids.filter((id) => id !== p.productId) : [...ids, p.productId]))}
                    />
                    {p.productName}
                  </label>
                );
              })}
            </div>
          )}
          <div className="mt-3 space-y-2 text-sm">
            <label className="block text-xs font-semibold text-gray-600">
              Start date
              <input type="date" className={`${input} mt-1 !w-auto font-normal`} min={isoDay(1)} value={start} onChange={(e) => setStart(e.target.value)} />
            </label>
            <p>Charge: <span className="font-semibold">{money(plan.price)}</span> plus GST, for {plan.durationDays} days.</p>
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
              <span>I accept that the plan charge applies even if I select fewer products than the plan allows, and that all sellers share visibility by rotation.</span>
            </label>
            <button type="button" className={btnPrimary} disabled={busy || !agreed || selected.length === 0 || !start} onClick={submit}>
              Confirm purchase
            </button>
          </div>
        </Panel>
      )}
      <Panel title={`My purchases${purchases.data ? ` (${purchases.data.total})` : ""}`}>
        <Table
          head={["Purchase", "Plan", "Period", "Products", "Status", ""]}
          error={purchases.error}
          empty="You have not featured any products yet."
          rows={
            purchases.data?.content.map((p) => [
              `#${p.purchaseId}`,
              p.planName,
              `${p.startDate} to ${p.endDate}`,
              <ul key="ids" className="text-xs text-gray-600">{p.productIds.map((id) => <li key={id}>{nameOf(id)}</li>)}</ul>,
              <div key="s">
                <Status value={p.status} />
                {p.paidAt && <p className="mt-1"><Status value="PAID" /></p>}
                {p.status === "AWAITING_PAYMENT" && <PaymentNote fee={p.feeAmount} dueAt={p.paymentDueAt} />}
              </div>,
              p.status === "AWAITING_PAYMENT" ? (
                <button key="c" type="button" className={btnDanger} onClick={() => cancel(p)}>Cancel</button>
              ) : null,
            ]) ?? null
          }
        />
        {purchases.data && <Pager page={page} totalPages={purchases.data.totalPages} onPage={setPage} />}
      </Panel>
      <Panel title="Views and clicks, last 30 days">
        <Table
          head={["Product", "Shown", "Clicks"]}
          error={stats.error}
          rows={stats.data?.map((s) => [nameOf(s.itemKey), s.impressions, s.clicks]) ?? null}
        />
      </Panel>
    </>
  );
}
