"use server";

import { getSuperAdmin } from "@/lib/admin";
import { getCurrentUser } from "@/lib/current-user";
import { getDatabase } from "@/lib/database";
import { drawSequence, loadPosts, todayCount } from "./data";
import { BAMBOO_DAILY_LIMIT, cleanBambooBody, type BambooPost } from "./rules";

export type WriteResult =
  | { status: "ok"; post: BambooPost; remaining: number | null }
  | { status: "signed-out" | "invalid" | "limit" | "error" };

/** Writes an anonymous post. remaining is null for the super administrator (no limit). */
export async function writeBambooPost(body: string): Promise<WriteResult> {
  const user = await getCurrentUser();
  if (!user) return { status: "signed-out" };
  const clean = cleanBambooBody(body);
  if (!clean) return { status: "invalid" };
  try {
    const [row] = await getDatabase()<{ id: string | null }[]>`
      select public.bamboo_write(${user.id}::uuid, ${clean}, ${BAMBOO_DAILY_LIMIT}) as id`;
    if (!row?.id) return { status: "limit" };
    const admin = await getSuperAdmin().catch(() => null);
    const remaining = admin ? null : Math.max(0, BAMBOO_DAILY_LIMIT - await todayCount(user.id));
    return { status: "ok", post: { id: row.id, body: clean, createdAt: new Date().toISOString() }, remaining };
  } catch {
    return { status: "error" };
  }
}

/** A new shuffled reading order, for when the current one runs out. */
export async function nextBambooSequence(): Promise<string[] | null> {
  return drawSequence().catch(() => null);
}

/** The posts for the next ids of the reading order. */
export async function loadBambooPosts(ids: string[]): Promise<BambooPost[] | null> {
  if (!Array.isArray(ids)) return null;
  return loadPosts(ids.filter((id) => typeof id === "string")).catch(() => null);
}

/** Super administrator only: removes a post. */
export async function deleteBambooPost(id: string): Promise<boolean> {
  const admin = await getSuperAdmin().catch(() => null);
  if (!admin || typeof id !== "string") return false;
  try {
    await getDatabase()`select public.bamboo_delete(${admin.id}::uuid, ${id}::uuid)`;
    return true;
  } catch {
    return false;
  }
}
