/**
 * A seller's name for the public storefront. A visitor who is not logged in sees a blurred stand-in, not the real name
 * with a CSS blur on top - so the name is not in the page for anyone to read from the markup. Like the price, the real
 * name appears once the buyer logs in.
 */
const HIDDEN_SELLER_LABEL = "Verified Pharma Seller";

export default function BlurredSellerName({
  name,
  visible,
  className = "",
}: {
  name?: string | null;
  /** True for a logged-in buyer. */
  visible: boolean;
  className?: string;
}) {
  if (!name) return null;
  if (visible) return <span className={className}>{name}</span>;
  return (
    <span
      aria-label="Seller name hidden until you log in"
      title="Login to view seller"
      className={`pointer-events-none select-none blur-[5px] ${className}`}
    >
      <span aria-hidden="true">{HIDDEN_SELLER_LABEL}</span>
    </span>
  );
}
