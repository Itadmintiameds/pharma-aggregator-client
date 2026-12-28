"use client";

import { useState } from "react";
import { toast } from "react-toastify";
import { btn, btnDanger, btnPrimary, input, money, PageTitle, Pager, Panel, Status, Table, useLoad, when } from "../ui";
import { isoDay, publishedProducts, seller, SellerProduct } from "@/src/services/seller/sellerPromotionService";
import PaymentNote from "../PaymentNote";

interface Config {
  enabled: boolean;
  feePerDay: number;
  maxDaysAhead: number;
  minDiscountPercent: number;
  paymentWindowHours: number;
}

interface Deal {
  paidAt: string | null;
  dealId: number;
  productName: string;
  dealDate: string;
  dealPrice: number;
  listPrice: number;
  feeAmount: number;
  quantityLimit: number | null;
  unitsSold: number;
  status: string;
  paymentDueAt: string | null;
  rejectionReason: string | null;
}

interface Result {
  content: Deal[];
  totalPages: number;
}

const PAGE_SIZE = 10;
/** What each column sorts by, in heading order. */
const SORT_BY: ((d: Deal) => string | number)[] = [
  (d) => d.dealId,
  (d) => d.productName.toLowerCase(),
  (d) => d.dealDate,
  (d) => d.dealPrice,
  (d) => d.unitsSold,
  (d) => d.status,
];

/** Every deal of this seller: the server cannot sort by column, so sorting and paging happen here. */
async function allDeals(): Promise<Deal[]> {
  const fetchPage = (page: number) => seller.get<Result>(`/seller-deals?page=${page}&size=50`);
  const first = await fetchPage(0);
  const rest = await Promise.all(Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, i) => fetchPage(i + 1)));
  return [first, ...rest].flatMap((result) => result.content);
}

const round = (n: number) => Math.round(n * 100) / 100;
const label = "block text-xs font-semibold text-gray-600";

/** Book a deal: product and batch, discount, quantity and day; then review and send for approval. */
function NewDeal({ config, onDone }: { config: Config; onDone: () => void }) {
  const products = useLoad(publishedProducts, "products");
  const [productId, setProductId] = useState("");
  const [pricingId, setPricingId] = useState("");
  const [discount, setDiscount] = useState("");
  const [quantity, setQuantity] = useState("");
  const [date, setDate] = useState(() => isoDay(1));
  const [review, setReview] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);

  const product: SellerProduct | undefined = products.data?.find((p) => p.productId === productId);
  const batches = product?.pricingDetails?.filter((b) => (b.stockQuantity ?? 0) > 0 && b.sellingPrice != null) ?? [];
  const batch = batches.find((b) => b.pricingId === pricingId);
  // The price buyers pay today: the batch price after its standing discount. The deal is a further discount on it.
  const listPrice = batch ? round(batch.sellingPrice! * (1 - (batch.discountPercentage ?? 0) / 100)) : null;
  const dealPrice = listPrice != null && discount !== "" ? round(listPrice * (1 - Number(discount) / 100)) : null;

  const problem = !batch
    ? "Choose a product and batch."
    : !(Number(discount) > 0 && Number(discount) < 100)
      ? "Enter a discount between 0 and 100%."
      : Number(discount) < config.minDiscountPercent
        ? `The discount must be at least ${config.minDiscountPercent}%.`
        : quantity !== "" && !(Number.isInteger(Number(quantity)) && Number(quantity) > 0 && Number(quantity) <= batch.stockQuantity!)
          ? `Quantity must be a whole number up to the batch stock (${batch.stockQuantity}).`
          : date <= isoDay() || date > isoDay(config.maxDaysAhead)
            ? `Choose a day from tomorrow, at most ${config.maxDaysAhead} days ahead.`
            : "";

  const submit = async () => {
    setBusy(true);
    try {
      await seller.post("/seller-deals", {
        productId,
        pricingId,
        dealDate: date,
        dealPrice,
        quantityLimit: quantity === "" ? null : Number(quantity),
      });
      toast.success("Deal sent for approval");
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (products.error) return <p className="text-sm text-red-700">{products.error}</p>;
  if (!products.data) return <p className="text-sm text-gray-500">Loading your products...</p>;
  if (products.data.length === 0) return <p className="text-sm text-gray-500">You have no published products yet.</p>;

  if (review) {
    return (
      <div className="space-y-3 text-sm">
        <dl className="grid max-w-md grid-cols-2 gap-y-1">
          <dt className="text-gray-500">Product</dt><dd className="font-medium">{product?.productName}</dd>
          <dt className="text-gray-500">Price today</dt><dd>{money(listPrice)}</dd>
          <dt className="text-gray-500">Deal price</dt><dd className="font-semibold text-green-700">{money(dealPrice)} ({discount}% off)</dd>
          <dt className="text-gray-500">Deal quantity</dt><dd>{quantity || "No limit"}</dd>
          <dt className="text-gray-500">Deal day</dt><dd>{date}, 12:00 AM to 11:59 PM IST</dd>
          <dt className="text-gray-500">Promotional charge</dt><dd>{money(config.feePerDay)} plus GST</dd>
        </dl>
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          <span>
            I accept the promotional terms: TiaMeds reviews the deal first; after approval the charge must be paid within{" "}
            {config.paymentWindowHours} hours, and the deal runs only for the chosen day or until the quantity is sold.
          </span>
        </label>
        <div className="flex gap-2">
          <button type="button" className={btn} onClick={() => setReview(false)}>Back</button>
          <button type="button" className={btnPrimary} disabled={!agreed || busy} onClick={submit}>Confirm and send</button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className={label}>
          Product
          <select className={`${input} mt-1 font-normal`} value={productId} onChange={(e) => { setProductId(e.target.value); setPricingId(""); }}>
            <option value="">Select...</option>
            {products.data.map((p) => (
              <option key={p.productId} value={p.productId}>{p.productName}</option>
            ))}
          </select>
        </label>
        <label className={label}>
          Batch
          <select className={`${input} mt-1 font-normal`} value={pricingId} disabled={!product} onChange={(e) => setPricingId(e.target.value)}>
            <option value="">{product && batches.length === 0 ? "No batch with stock" : "Select..."}</option>
            {batches.map((b) => (
              <option key={b.pricingId} value={b.pricingId}>
                {b.batchLotNumber ?? b.pricingId} - {b.stockQuantity} in stock
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          Deal discount (%)
          <input className={`${input} mt-1 font-normal`} type="number" min={0} max={99} step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} />
        </label>
        <label className={label}>
          Deal quantity (optional)
          <input className={`${input} mt-1 font-normal`} type="number" min={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
        </label>
        <label className={label}>
          Deal date
          <input className={`${input} mt-1 font-normal`} type="date" min={isoDay(1)} max={isoDay(config.maxDaysAhead)} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>
      {batch && (
        <p className="text-sm text-gray-700">
          Price today {money(listPrice)}. Deal price <span className="font-semibold text-green-700">{money(dealPrice)}</span>.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={btnPrimary} disabled={problem !== ""} onClick={() => setReview(true)}>Review</button>
        {problem && <span className="text-xs text-gray-500">{problem}</span>}
      </div>
    </div>
  );
}

export default function SellerDeals() {
  const [page, setPage] = useState(0);
  const [creating, setCreating] = useState(false);
  const config = useLoad(() => seller.get<Config>("/seller-deals/config"), "config");
  const deals = useLoad(allDeals, "deals");
  const [sort, setSort] = useState<{ column: number; ascending: boolean } | null>(null);
  const toggleSort = (column: number) => {
    setSort((current) => ({ column, ascending: current?.column === column ? !current.ascending : true }));
    setPage(0);
  };

  // Until a heading is clicked the server's order (newest booking first) is kept.
  const sorted =
    deals.data && sort
      ? [...deals.data].sort((a, b) => {
          const [x, y] = [SORT_BY[sort.column](a), SORT_BY[sort.column](b)];
          return (x < y ? -1 : x > y ? 1 : 0) * (sort.ascending ? 1 : -1);
        })
      : deals.data;
  const totalPages = Math.ceil((sorted?.length ?? 0) / PAGE_SIZE);
  const shownPage = Math.min(page, Math.max(0, totalPages - 1));

  const cancel = async (deal: Deal) => {
    if (!window.confirm(`Withdraw deal #${deal.dealId}?`)) return;
    try {
      await seller.post(`/seller-deals/${deal.dealId}/cancel`);
      toast.success("Deal withdrawn");
      deals.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle title="Deals of the Day" subtitle="One-day offers on your products, shown on the home page." />
        {config.data?.enabled && !creating && (
          <button type="button" className={btnPrimary} onClick={() => setCreating(true)}>Create new deal</button>
        )}
      </div>
      {config.error && <p className="text-sm text-red-700">{config.error}</p>}
      {config.data && (
        <p className="rounded-lg bg-primary-50 px-3 py-2 text-sm text-gray-700">
          {config.data.enabled
            ? `Charge ${money(config.data.feePerDay)} per product per day plus GST. Minimum discount ${config.data.minDiscountPercent}%.`
            : "Deal of the Day bookings are closed right now."}
        </p>
      )}
      {creating && config.data && (
        <Panel title="New deal" actions={<button type="button" className={btn} onClick={() => setCreating(false)}>Close</button>}>
          <NewDeal config={config.data} onDone={() => { setCreating(false); setPage(0); deals.reload(); }} />
        </Panel>
      )}
      <Panel title={`My deals${deals.data ? ` (${deals.data.length})` : ""}`}>
        <Table
          head={["Deal", "Product", "Date", "Price", "Sold", "Status", ""]}
          error={deals.error}
          empty="You have not booked any deals yet."
          sort={sort}
          onSort={toggleSort}
          rows={
            sorted?.slice(shownPage * PAGE_SIZE, (shownPage + 1) * PAGE_SIZE).map((d) => [
              `#${d.dealId}`,
              d.productName,
              d.dealDate,
              <div key="p">
                <p className="font-semibold">{money(d.dealPrice)}</p>
                <p className="text-xs text-gray-400 line-through">{money(d.listPrice)}</p>
              </div>,
              `${d.unitsSold} / ${d.quantityLimit ?? "no limit"}`,
              <div key="s">
                <Status value={d.status} />
                {d.paidAt && <p className="mt-1"><Status value="PAID" /></p>}
                {d.status === "AWAITING_PAYMENT" && <PaymentNote fee={d.feeAmount} dueAt={d.paymentDueAt} />}
                {d.rejectionReason && <p className="mt-1 text-xs text-gray-500">{d.rejectionReason}</p>}
                {d.paymentDueAt && d.status === "PENDING_APPROVAL" && <p className="mt-1 text-xs text-gray-500">Decision by {when(d.paymentDueAt)}</p>}
              </div>,
              ["PENDING_APPROVAL", "AWAITING_PAYMENT"].includes(d.status) ? (
                <button key="c" type="button" className={btnDanger} onClick={() => cancel(d)}>Withdraw</button>
              ) : null,
            ]) ?? null
          }
        />
        {sorted && <Pager page={shownPage} totalPages={totalPages} onPage={setPage} />}
      </Panel>
    </>
  );
}
