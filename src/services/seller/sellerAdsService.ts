import api from "@/src/lib/api";

// Seller-paid ads (product-service /seller-ads/**). The seller is identified by the JWT, never by an id we send,
// and a seller can only ever read or change their own requests. Responses are wrapped as { status, message, data }.
// Dates are plain calendar days (yyyy-MM-dd, India time); money is rupees as numbers.

export type CampaignStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "CHANGES_REQUESTED"
  | "APPROVED"
  | "SCHEDULED"
  | "LIVE"
  | "PAUSED"
  | "EXPIRED"
  | "REJECTED"
  | "CANCELLED";

export interface AdSlot {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  tier: "PREMIUM" | "STANDARD";
  position: number;
  pricePerDay: number;
  minDays: number;
  maxDays: number;
  capacity: number;
}

export interface AdSlotAvailability {
  slot: AdSlot;
  available: boolean;
  freeCapacity: number;
  totalForRange: number | null;
  days: number | null;
  reason: string | null;
}

export interface AdQuote {
  slotId: number;
  startDate: string;
  endDate: string;
  days: number;
  pricePerDay: number;
  amount: number;
  gstPercent: number;
  gstAmount: number;
  totalAmount: number;
  available: boolean;
  reason: string | null;
}

export interface CampaignEvent {
  fromStatus?: CampaignStatus | null;
  toStatus?: CampaignStatus | null;
  actor: string;
  actorType: string;
  note?: string | null;
  at: string;
}

export interface AdCampaign {
  id: number;
  slotId: number;
  slotName: string;
  title: string;
  subtitle?: string | null;
  badgeText?: string | null;
  buttonText?: string | null;
  imageUrl: string;
  altText?: string | null;
  linkUrl?: string | null;
  productId?: string | null;
  openInNewTab?: boolean | null;
  startDate: string;
  endDate: string;
  days: number;
  pricePerDay: number;
  amount: number;
  gstPercent: number;
  gstAmount: number;
  totalAmount: number;
  status: CampaignStatus;
  rejectionReason?: string | null;
  adminNote?: string | null;
  paymentStatus: "UNPAID" | "PAID" | "PARTIALLY_REFUNDED" | "REFUNDED";
  paymentReference?: string | null;
  paidAt?: string | null;
  holdExpiresAt?: string | null;
  refundAmount?: number | null;
  refundSettledAt?: string | null;
  createdAt: string;
  version: number;
  events?: CampaignEvent[];
}

export interface AdCampaignInput {
  slotId: number;
  title: string;
  subtitle?: string;
  badgeText?: string;
  buttonText?: string;
  imageUrl: string;
  altText?: string;
  linkUrl?: string;
  productId?: string;
  openInNewTab?: boolean;
  startDate: string;
  endDate: string;
  /** true = send for review straight away. */
  submit?: boolean;
  /** Required when editing: the version you loaded. */
  version?: number;
}

export interface PageResult<T> {
  content: T[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}

export interface DailyStat {
  date: string;
  impressions: number;
  clicks: number;
}

/** Readable message from an API error: validation details first, then the server message. */
export function adsErrorMessage(error: unknown, fallback = "Something went wrong"): string {
  const err = error as { response?: { status?: number; data?: { message?: string; data?: unknown } }; message?: string };
  const body = err?.response?.data;
  if (err?.response?.status === 503) return "Ads are temporarily unavailable. Please try again in a minute.";
  if (!body) return err?.message || fallback;
  const details =
    body.data && typeof body.data === "object" ? Object.values(body.data as Record<string, string>).join(", ") : "";
  return [body.message, details].filter(Boolean).join(": ") || fallback;
}

export const isConflict = (error: unknown) => (error as { response?: { status?: number } })?.response?.status === 409;

export async function getSlots(start?: string, end?: string, signal?: AbortSignal): Promise<AdSlotAvailability[]> {
  const res = await api.get("/seller-ads/slots", { params: { start, end }, signal });
  return res.data?.data ?? [];
}

export async function getQuote(slotId: number, start: string, end: string, signal?: AbortSignal): Promise<AdQuote> {
  const res = await api.get("/seller-ads/quote", { params: { slotId, start, end }, signal });
  return res.data?.data;
}

export async function listCampaigns(status: string, page: number, size = 10): Promise<PageResult<AdCampaign>> {
  const res = await api.get("/seller-ads/campaigns", {
    params: { status: status === "ALL" ? undefined : status, page, size },
  });
  return res.data?.data;
}

export const getCampaign = async (id: number): Promise<AdCampaign> => (await api.get(`/seller-ads/campaigns/${id}`)).data?.data;

export const createCampaign = async (input: AdCampaignInput): Promise<AdCampaign> =>
  (await api.post("/seller-ads/campaigns", input)).data?.data;

export const updateCampaign = async (id: number, input: AdCampaignInput): Promise<AdCampaign> =>
  (await api.put(`/seller-ads/campaigns/${id}`, input)).data?.data;

export const submitCampaign = async (id: number): Promise<AdCampaign> =>
  (await api.post(`/seller-ads/campaigns/${id}/submit`)).data?.data;

/** Local/demo only: marks an approved ad paid without money. 404 when the server has it switched off. */
export const testPayCampaign = async (id: number): Promise<AdCampaign> =>
  (await api.post(`/seller-ads/campaigns/${id}/test-payment`)).data?.data;

export const cancelCampaign = async (id: number, note?: string): Promise<AdCampaign> =>
  (await api.post(`/seller-ads/campaigns/${id}/cancel`, { note: note ?? null })).data?.data;

export const getCampaignStats = async (id: number): Promise<DailyStat[]> =>
  (await api.get(`/seller-ads/campaigns/${id}/stats`)).data?.data ?? [];

export async function uploadAdImage(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const res = await api.post("/seller-ads/images", form);
  return res.data?.data?.url;
}
