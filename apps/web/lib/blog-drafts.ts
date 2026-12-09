// Who may open a draft blog post (lib/blog-posts.ts, draft: true): local development, or the site's super admin.

export async function canPreviewDrafts(userId: string | undefined): Promise<boolean> {
  if (process.env.NODE_ENV !== "production") return true;
  if (!userId) return false;
  const { getAccountPlan } = await import("@/lib/account-plan");
  return (await getAccountPlan(userId).catch(() => null))?.superAdmin ?? false;
}
