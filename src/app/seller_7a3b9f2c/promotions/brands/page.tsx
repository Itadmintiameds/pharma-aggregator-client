"use client";

import { useState } from "react";
import { toast } from "react-toastify";
import { btn, btnDanger, Field, Form, money, PageTitle, Pager, Panel, Status, Table, useLoad, Values } from "../ui";
import { isoDay, seller } from "@/src/services/seller/sellerPromotionService";
import PaymentNote from "../PaymentNote";

interface Booking {
  paidAt: string | null;
  subscriptionId: number;
  brandName: string;
  tagline: string | null;
  bannerUrl: string | null;
  startDate: string;
  endDate: string;
  feeAmount: number;
  status: string;
  paymentDueAt: string | null;
  contentStatus: string | null;
  contentRejectionReason: string | null;
}

const CONTENT: Field[] = [
  { name: "tagline", label: "Tagline", maxLength: 120, placeholder: "e.g. Genuine medicines, delivered fast", hint: "Optional. Plain text, no links. Shown after approval." },
  { name: "bannerUrl", label: "Banner image URL", type: "url", maxLength: 500, placeholder: "https://...", hint: "Optional. Must start with https://. Shown after approval." },
];

// ponytail: button only - promotions have no online checkout yet; wire it to the payment gateway when there is one
const payNow = () => toast.info("Online payment is not available yet. Pay by bank transfer and share the reference with TiaMeds.");

export default function SellerBrands() {
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<Booking | null>(null);
  const bookings = useLoad(
    () => seller.get<{ content: Booking[]; total: number; totalPages: number }>(`/seller-brands/subscriptions?page=${page}&size=10`),
    String(page)
  );

  const run = async (request: Promise<unknown>, done: string, after?: () => void) => {
    try {
      await request;
      toast.success(done);
      after?.();
      bookings.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const book = (values: Values) =>
    run(seller.post("/seller-brands/subscriptions", values), "Booking created. Complete the payment to activate it.", () => setPage(0));

  return (
    <>
      <PageTitle title="Featured Brands" subtitle="Show your logo on the home page. Buyers who click it see only your products. The charge is per day plus GST." />
      <Panel title="Feature my store">
        <Form
          fields={[
            { name: "startDate", label: "Start date", type: "date", required: true, hint: `From ${isoDay(1)}` },
            { name: "days", label: "Number of days", type: "number", required: true, placeholder: "e.g. 7", hint: "Charged per day, plus GST" },
            ...CONTENT,
          ]}
          submitLabel="Book"
          columns={2}
          onSubmit={book}
        />
      </Panel>
      {editing && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => e.target === e.currentTarget && setEditing(null)}
          onKeyDown={(e) => e.key === "Escape" && setEditing(null)}
        >
          <div role="dialog" aria-modal="true" aria-label={`Booking ${editing.subscriptionId}`} className="max-h-[90vh] w-full max-w-3xl overflow-y-auto">
            <Panel
              title={`Edit content of booking #${editing.subscriptionId}`}
              actions={<button type="button" autoFocus className={btn} onClick={() => setEditing(null)}>Close</button>}
            >
              {editing.status === "PENDING_PAYMENT" && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                  <span>Payment pending: {money(editing.feeAmount)} plus GST</span>
                  <button type="button" className={btn} onClick={payNow}>Pay now</button>
                </div>
              )}
              <Form
                key={editing.subscriptionId}
                fields={CONTENT}
                initial={editing as unknown as Values}
                submitLabel="Send for review"
                columns={2}
                onCancel={() => setEditing(null)}
                onSubmit={(values) => run(seller.put(`/seller-brands/subscriptions/${editing.subscriptionId}/content`, values), "Content sent for review", () => setEditing(null))}
              />
            </Panel>
          </div>
        </div>
      )}
      <Panel title={`My bookings${bookings.data ? ` (${bookings.data.total})` : ""}`}>
        <Table
          head={["Booking", "Shown as", "Period", "Charge", "Status", ""]}
          error={bookings.error}
          empty="You have not booked a feature yet."
          rows={
            bookings.data?.content.map((b) => [
              `#${b.subscriptionId}`,
              <div key="c">
                <p>{b.brandName}</p>
                {/* tagline and its review state sit under the name, so the table needs no extra column */}
                {b.tagline && <p className="mt-1 text-xs text-gray-500">{b.tagline}</p>}
                {b.contentStatus && b.contentStatus !== "NONE" && <p className="mt-1"><Status value={b.contentStatus} /></p>}
                {b.contentRejectionReason && <p className="mt-1 text-xs text-gray-500">{b.contentRejectionReason}</p>}
              </div>,
              <div key="p" className="whitespace-nowrap">
                <p>{b.startDate}</p>
                <p className="text-xs text-gray-500">to {b.endDate}</p>
              </div>,
              money(b.feeAmount),
              <div key="s">
                <Status value={b.status} />
                {b.paidAt && <p className="mt-1"><Status value="PAID" /></p>}
                {b.status === "PENDING_PAYMENT" && <PaymentNote fee={b.feeAmount} dueAt={b.paymentDueAt} />}
              </div>,
              <div key="a" className="flex justify-end gap-2 whitespace-nowrap">
                {b.status === "PENDING_PAYMENT" && (
                  <button type="button" className={btn} onClick={payNow}>Pay now</button>
                )}
                {["PENDING_PAYMENT", "SCHEDULED", "ACTIVE"].includes(b.status) && (
                  <button type="button" className={btn} onClick={() => setEditing(b)}>Edit content</button>
                )}
                {b.status === "PENDING_PAYMENT" && (
                  <button
                    type="button"
                    className={btnDanger}
                    onClick={() => window.confirm(`Cancel booking #${b.subscriptionId}?`) && run(seller.post(`/seller-brands/subscriptions/${b.subscriptionId}/cancel`), "Booking cancelled")}
                  >
                    Cancel
                  </button>
                )}
              </div>,
            ]) ?? null
          }
        />
        {bookings.data && <Pager page={page} totalPages={bookings.data.totalPages} onPage={setPage} />}
      </Panel>
      <p className="text-xs text-gray-400">You need an approved account and at least one published, in-stock product. The logo is your profile image.</p>
    </>
  );
}
