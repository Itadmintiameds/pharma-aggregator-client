// A product's return policy as the seller product forms hold it, and as product-service expects it.

export const DEFAULT_RETURN_PERIOD_DAYS = 7;

export interface ReturnPolicyForm {
  returnable: boolean;
  returnPeriodDays: string;
}

export const returnPolicyDefaults: ReturnPolicyForm = {
  returnable: true,
  returnPeriodDays: String(DEFAULT_RETURN_PERIOD_DAYS),
};

/** Form state for a loaded product; products saved before the policy existed are returnable for 7 days. */
export function returnPolicyFromProduct(data: {
  returnable?: boolean | null;
  returnPeriodDays?: number | null;
}): ReturnPolicyForm {
  if (data.returnable === false) {
    return { returnable: false, returnPeriodDays: "" };
  }
  return {
    returnable: true,
    returnPeriodDays: String(data.returnPeriodDays ?? DEFAULT_RETURN_PERIOD_DAYS),
  };
}

/** Error for the return period field, or undefined when the policy is valid. */
export function returnPeriodError(form: ReturnPolicyForm): string | undefined {
  if (!form.returnable) return undefined;
  const value = form.returnPeriodDays.trim();
  if (!value) return "Return period is required";
  if (!/^\d+$/.test(value) || Number(value) <= 0) return "Enter a whole number of days greater than 0";
  return undefined;
}

/**
 * Request fields for the policy. An invalid period sends nothing, so product-service keeps the current
 * policy — only drafts get that far, since publishing is blocked by returnPeriodError.
 */
export function returnPolicyPayload(form: ReturnPolicyForm): {
  returnable?: boolean;
  returnPeriodDays?: number | null;
} {
  if (!form.returnable) return { returnable: false, returnPeriodDays: null };
  if (returnPeriodError(form)) return {};
  return { returnable: true, returnPeriodDays: Number(form.returnPeriodDays.trim()) };
}

export type ReturnBadgeTone = "open" | "upcoming" | "closed" | "none" | "info";

export interface ReturnBadge {
  tone: ReturnBadgeTone;
  label: string;
  /** Longer explanation for a tooltip. */
  hint: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;
// Seller-order statuses after a completed delivery that mean a return is already in progress or done.
const RETURN_IN_PROGRESS_LABELS: Record<string, string> = {
  RETURN_REQUESTED: "Return requested",
  RETURN_APPROVED: "Return approved",
  RETURNED: "Returned",
  REFUNDED: "Refunded",
};

/**
 * What a buyer should see about returning one ordered item, from its price-time snapshot of the product's policy and
 * the seller order's progress. Returns null when it is not worth showing (cancelled orders). `now` is passed in so
 * render stays pure.
 */
export function returnBadge(args: {
  returnable?: boolean | null;
  returnPeriodDays?: number | null;
  sellerOrderStatus?: string | null;
  deliveredAt?: string | null;
  now: number;
}): ReturnBadge | null {
  const { returnable, sellerOrderStatus, deliveredAt, now } = args;
  const days = args.returnPeriodDays ?? DEFAULT_RETURN_PERIOD_DAYS;
  const status = sellerOrderStatus ?? "";

  if (status === "CANCELLED") return null;
  if (returnable === false) {
    return { tone: "none", label: "Not returnable", hint: "The seller does not accept returns for this product." };
  }
  if (RETURN_IN_PROGRESS_LABELS[status]) {
    return { tone: "info", label: RETURN_IN_PROGRESS_LABELS[status], hint: "Open the order to see the return." };
  }

  const delivered = status === "DELIVERED" || status === "RETURN_REJECTED";
  if (!delivered) {
    return {
      tone: "upcoming",
      label: `${days}-day return`,
      hint: `Returnable within ${days} days after delivery.`,
    };
  }

  const deliveredMs = deliveredAt ? new Date(deliveredAt).getTime() : NaN;
  if (!Number.isFinite(deliveredMs)) {
    return { tone: "open", label: `Return open · ${days}-day window`, hint: `Returnable within ${days} days of delivery.` };
  }
  const msLeft = deliveredMs + days * DAY_MS - now;
  if (msLeft <= 0) {
    return { tone: "closed", label: "Return window closed", hint: `The ${days}-day return window after delivery has ended.` };
  }
  const daysLeft = Math.ceil(msLeft / DAY_MS);
  return {
    tone: "open",
    label: `Return open · ${daysLeft} day${daysLeft === 1 ? "" : "s"} left`,
    hint: `You can raise a return until ${new Date(deliveredMs + days * DAY_MS).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })}.`,
  };
}

/** Buyer-facing label, e.g. "7-day return" or "Not returnable". */
export function returnPolicyLabel(returnable?: boolean | null, returnPeriodDays?: number | null): string {
  if (returnable === false) return "Not returnable";
  return `${returnPeriodDays ?? DEFAULT_RETURN_PERIOD_DAYS}-day return`;
}
