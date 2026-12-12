"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAccountPlan } from "@/lib/account-plan";
import { getDatabase } from "@/lib/database";
import { PAGE_ID_PATTERN } from "@/lib/page-revisions";
import { createClient } from "@/lib/supabase/server";

/** Publishes or unpublishes one of the owner's links. Unpublishing frees a slot. */
export async function setPageLive(data: FormData) {
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) redirect("/account/login");
  const pageId = String(data.get("pageId") ?? "");
  const live = data.get("live") === "1";
  if (!PAGE_ID_PATTERN.test(pageId)) redirect("/hosting");

  const account = await getAccountPlan(user.id);
  const [row] = await getDatabase()<{ result: string }[]>`
    select public.set_page_live(${user.id}::uuid, ${pageId}::uuid, ${live}, ${account.limits.maxLinks}) as result
  `;
  revalidatePath("/hosting");
  if (row?.result === "limit") redirect("/hosting?notice=link_limit");
  redirect(`/hosting?notice=${live ? "published" : "unpublished"}`);
}

/** Shows or hides one of the owner's pages in tagworks.io/search (the link keeps working either way). */
export async function setPageSearchable(data: FormData) {
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) redirect("/account/login");
  const pageId = String(data.get("pageId") ?? "");
  const searchable = data.get("searchable") === "1";
  if (!PAGE_ID_PATTERN.test(pageId)) redirect("/hosting");
  await getDatabase()`select public.set_page_searchable(${user.id}::uuid, ${pageId}::uuid, ${searchable})`;
  revalidatePath("/hosting");
  redirect(`/hosting?notice=${searchable ? "search_shown" : "search_hidden"}`);
}
