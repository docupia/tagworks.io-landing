"use server";
import { redirect } from "next/navigation";
import { getDatabase } from "@/lib/database";
import { sendEmail } from "@/lib/email";
import { getSiteUrl } from "@/lib/env";
import { getLocale } from "@/lib/i18n-server";
import {
  confirmationEmail, hashToken, isToken, newToken, parseSubscribe, SUBSCRIBE_PATH,
} from "@/lib/newsletter";

function done(query: string): never {
  redirect(`${SUBSCRIBE_PATH}?${query}`);
}

export async function subscribe(data: FormData) {
  // Bots fill every field; people never see this one.
  if (String(data.get("website") ?? "") !== "") done("sent=1");
  const parsed = parseSubscribe(data, await getLocale());
  if (!parsed.ok) done("error=email");
  const { value: input } = parsed;

  const token = newToken();
  let result: string | undefined;
  try {
    const [row] = await getDatabase()<{ result: string }[]>`
      select public.newsletter_subscribe(${input.email}, ${input.locale}, ${hashToken(token)}, ${newToken()}, ${input.source}) as result`;
    result = row?.result;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P0429") done("error=too_many");
    throw error;
  }
  // Already subscribed: say the same thing as for a new address, so the form
  // can't be used to find out who is subscribed.
  if (result !== "send") done("sent=1");
  const sent = await sendEmail(confirmationEmail(input, token, getSiteUrl()));
  done(sent ? "sent=1" : "error=send");
}

export async function confirmSubscription(data: FormData) {
  const token = data.get("token");
  if (!isToken(token)) done("error=link");
  const [row] = await getDatabase()<{ email: string | null }[]>`select public.newsletter_confirm(${hashToken(token as string)}) as email`;
  done(row?.email ? "confirmed=1" : "error=link");
}

export async function unsubscribe(data: FormData) {
  const token = data.get("token");
  if (!isToken(token)) done("error=link");
  const [row] = await getDatabase()<{ email: string | null }[]>`select public.newsletter_unsubscribe(${token as string}) as email`;
  done(row?.email ? "unsubscribed=1" : "error=link");
}
