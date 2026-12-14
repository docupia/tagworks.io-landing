// Bamboo Echo rules, shared by the page, the server actions and the tests.
// Kept in sync with supabase/migrations/202612140001_bamboo_echo.sql.

/** About one A4 page of text. */
export const BAMBOO_MAX_LENGTH = 2000;
/** Posts a member can write per day (Korea time); the super administrator has no limit. */
export const BAMBOO_DAILY_LIMIT = 10;
/** Ids drawn for one shuffled reading order; a new order is drawn when it runs out. */
export const BAMBOO_SEQUENCE_SIZE = 200;
/** Posts loaded at a time from the order (the current one and a few ahead). */
export const BAMBOO_PAGE_SIZE = 5;

export interface BambooPost { id: string; body: string; createdAt: string }

/** Trims a draft and checks it fits; returns null when it is empty or too long. */
export function cleanBambooBody(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const body = value.replace(/\r\n?/g, "\n").trim();
  return body.length >= 1 && body.length <= BAMBOO_MAX_LENGTH ? body : null;
}
