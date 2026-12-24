import { money, when } from "./ui";

/** There is no online checkout for promotions yet: the seller pays and TiaMeds records the reference. */
export default function PaymentNote({ fee, dueAt }: { fee: number; dueAt?: string | null }) {
  return (
    <p className="mt-1 max-w-56 text-xs text-amber-800">
      Pay {money(fee)} plus GST and share the payment reference with TiaMeds{dueAt ? ` by ${when(dueAt)}` : ""}.
    </p>
  );
}
