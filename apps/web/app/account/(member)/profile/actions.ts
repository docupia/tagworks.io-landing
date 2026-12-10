"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getDatabase } from "@/lib/database";
import { PUBLIC_USERNAME_PATTERN } from "@/lib/public-username";

// The form lives on /account/profile and in TagWorks Hosting's settings panel (/hosting).
function back(data: FormData, query: string): never {
  if (data.get("from") === "hosting") redirect(`/hosting?settings=1&username=${query.replace(/^(error|saved)=/, "")}#username`);
  redirect(`/account/profile?${query}`);
}

export async function savePublicUsername(data: FormData) {
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) redirect("/account/login");
  const username = String(data.get("username") ?? "").trim().toLowerCase();
  if (!PUBLIC_USERNAME_PATTERN.test(username)) back(data, "error=invalid");
  try {
    const sql = getDatabase();
    await sql`select public.set_public_username(${user.id}::uuid,${username})`;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "23505") {
      back(data, "error=taken");
    }
    throw error;
  }
  revalidatePath("/", "layout");
  back(data, "saved=saved");
}
