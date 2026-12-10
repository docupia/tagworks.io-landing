import { redirect } from "next/navigation";

// The affiliate program is explained on /labs/hosting (the ?ref= cookie is set by proxy.ts first).
export default function AffiliatesPage() {
  redirect("/labs/hosting#affiliates");
}
