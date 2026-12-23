"use server";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getReconciledAccountPlan, getAccountPlan } from "@/lib/account-plan";
import { getSuperAdmin, INQUIRY_STATUSES, parseCustomPlanForm } from "@/lib/admin";
import { syncSubscriptionFromPayPal } from "@/lib/billing";
import { getDatabase } from "@/lib/database";
import { CONSULTING_STATUSES } from "@/lib/consulting";
import { ADMIN_BETA_STATUSES } from "@/lib/notes/beta";

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function updateInquiry(data: FormData) {
  const admin = await getSuperAdmin();
  if (!admin) notFound();
  const id = String(data.get("id") ?? "");
  const status = String(data.get("status") ?? "");
  if (!UUID.test(id) || !(INQUIRY_STATUSES as readonly string[]).includes(status)) redirect("/admin?tab=plans&error=invalid");
  const note = String(data.get("note") ?? "").slice(0, 2000);
  const sql = getDatabase();
  await sql`select public.admin_update_inquiry(${admin.id}::uuid, ${id}::uuid, ${status}, ${note})`;
  revalidatePath("/admin");
  redirect("/admin?tab=plans&saved=inquiry");
}

export async function setCustomPlan(data: FormData) {
  const admin = await getSuperAdmin();
  if (!admin) notFound();
  const ownerId = String(data.get("owner_id") ?? "");
  const email = String(data.get("email") ?? "");
  const back = `/admin?tab=plans&email=${encodeURIComponent(email)}`;
  if (!UUID.test(ownerId)) redirect(`${back}&error=invalid`);
  const parsed = parseCustomPlanForm(data);
  if (!parsed.ok) redirect(`${back}&error=invalid`);
  const input = parsed.value;

  const sql = getDatabase();
  await sql`
    select public.admin_set_custom_plan(
      ${admin.id}::uuid, ${ownerId}::uuid, ${input.plan},
      ${input.maxLinks}::integer, ${input.monthlyViews}::integer,
      ${input.priceUsd}::numeric, ${input.note}
    )
  `;
  if (input.plan === "free") {
    // Re-apply a PayPal subscription the account still has, if any.
    const account = await getAccountPlan(ownerId);
    if (account.paypalSubscriptionId) {
      await syncSubscriptionFromPayPal(account.paypalSubscriptionId).catch((error) => {
        console.error("Could not re-sync the PayPal subscription.", error instanceof Error ? error.message : error);
      });
    }
  }
  await getReconciledAccountPlan(ownerId);
  revalidatePath("/admin");
  redirect(`${back}&saved=plan`);
}

/** Notes beta: select, decline or reopen an application ("selected" records the beta-tester entitlement). */
export async function decideNotesBeta(data: FormData) {
  const admin = await getSuperAdmin();
  if (!admin) notFound();
  const ownerId = String(data.get("owner_id") ?? "");
  const status = String(data.get("status") ?? "");
  if (!UUID.test(ownerId) || !(ADMIN_BETA_STATUSES as readonly string[]).includes(status)) redirect("/admin?tab=beta&error=invalid");
  const note = String(data.get("note") ?? "").slice(0, 2000);
  await getDatabase()`select public.admin_decide_notes_beta(${admin.id}::uuid, ${ownerId}::uuid, ${status}, ${note})`;
  revalidatePath("/admin");
  redirect("/admin?tab=beta&saved=beta");
}

/** Comments on Labs, blog and Web Design Lab pages: delete one. */
export async function deleteFeedbackComment(data: FormData) {
  const admin = await getSuperAdmin();
  if (!admin) notFound();
  const id = String(data.get("id") ?? "");
  if (!UUID.test(id)) redirect("/admin?tab=feedback&error=invalid");
  await getDatabase()`select public.feedback_delete_comment(${admin.id}::uuid, ${id}::uuid)`;
  revalidatePath("/admin");
  redirect("/admin?tab=feedback&saved=feedback");
}

/** /consulting inquiries: move along new → replied → call → proposal → won/closed. */
export async function updateConsultingInquiry(data: FormData) {
  const admin = await getSuperAdmin();
  if (!admin) notFound();
  const id = String(data.get("id") ?? "");
  const status = String(data.get("status") ?? "");
  if (!UUID.test(id) || !(CONSULTING_STATUSES as readonly string[]).includes(status)) redirect("/admin?tab=consulting&error=invalid");
  const note = String(data.get("note") ?? "").slice(0, 2000);
  await getDatabase()`select public.admin_update_consulting_inquiry(${admin.id}::uuid, ${id}::uuid, ${status}, ${note})`;
  revalidatePath("/admin");
  redirect("/admin?tab=consulting&saved=consulting");
}
