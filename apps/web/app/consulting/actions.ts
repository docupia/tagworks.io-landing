"use server";
import { redirect } from "next/navigation";
import { CONSULTING_PATH, consultingAdminEmail, parseWebsiteRequest } from "@/lib/consulting";
import { getCurrentUser } from "@/lib/current-user";
import { getDatabase } from "@/lib/database";
import { sendAdminEmail } from "@/lib/email";
import { getSiteUrl } from "@/lib/env";
import { getLocale } from "@/lib/i18n-server";

/** "Request a Website" form. Same storage, rate limit and admin notice as the earlier consulting form. */
export async function submitConsultingInquiry(data: FormData) {
  // Bots fill every field; people never see this one.
  if (String(data.get("website") ?? "") !== "") redirect(`${CONSULTING_PATH}?sent=1#contact`);

  const parsed = parseWebsiteRequest(data, await getLocale());
  if (!parsed.ok) redirect(`${CONSULTING_PATH}?error=${parsed.error}#contact`);
  const input = parsed.value;
  const user = await getCurrentUser();
  const ownerId = user?.id ?? null;

  try {
    await getDatabase()`
      select public.submit_consulting_inquiry(
        ${ownerId}::uuid, ${input.name}, ${input.email}, ${input.company},
        ${input.topic}, ${input.message}, ${input.locale}
      )`;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P0429") {
      redirect(`${CONSULTING_PATH}?error=too_many#contact`);
    }
    throw error;
  }

  await sendAdminEmail(consultingAdminEmail(input, ownerId, getSiteUrl())).catch(() => false);
  redirect(`${CONSULTING_PATH}?sent=1#contact`);
}
