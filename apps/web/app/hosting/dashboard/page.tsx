import { redirect } from "next/navigation";

// "My pages" moved to /hosting itself (the app). Kept so old links and bookmarks work.
export default async function DashboardRedirect({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const { notice } = await searchParams;
  redirect(notice ? `/hosting?notice=${encodeURIComponent(notice)}` : "/hosting");
}
