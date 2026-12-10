"use server";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { getDatabase } from "@/lib/database";
import { sendAdminEmail } from "@/lib/email";
import { getSiteUrl } from "@/lib/env";
import { getLocale } from "@/lib/i18n-server";
import { BETA_PATH, betaAdminEmail, parseBetaApplication } from "@/lib/notes/beta";
import { getBetaApplication } from "@/lib/notes/beta-server";

const LOGIN = `/account/login?next=${encodeURIComponent(BETA_PATH)}`;

export async function applyForNotesBeta(data: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect(LOGIN);
  const parsed = parseBetaApplication(data, await getLocale());
  if (!parsed.ok) redirect(`${BETA_PATH}?error=${parsed.error}`);
  const input = parsed.value;

  const before = await getBetaApplication(user.id);
  const sql = getDatabase();
  const [row] = await sql<{ status: string }[]>`
    select public.notes_beta_apply(${user.id}::uuid, ${sql.array(input.devices)}::text[], ${input.useCase}, ${input.locale}) as status`;
  // Tell the admin about new applications only, not every edit.
  if (row?.status === "applied" && (!before || before.status === "withdrawn")) {
    await sendAdminEmail(betaAdminEmail(input, user.email ?? user.id, getSiteUrl())).catch(() => false);
  }
  redirect(`${BETA_PATH}?saved=1`);
}

export async function withdrawFromNotesBeta() {
  const user = await getCurrentUser();
  if (!user) redirect(LOGIN);
  await getDatabase()`select public.notes_beta_withdraw(${user.id}::uuid)`;
  redirect(`${BETA_PATH}?withdrawn=1`);
}
