import { permanentRedirect } from "next/navigation";

// Pricing lives on /labs/hosting with the rest of what Hosting is.
export default function PricingPage() {
  permanentRedirect("/labs/hosting#pricing");
}
