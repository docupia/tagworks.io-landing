// Comments and 5-star ratings under Labs apps, blog posts and Web Design Lab experiments:
// rules shared by the API, the section on the page and /admin.
// Database side: supabase/migrations/202612230002_feedback.sql.

export const COMMENT_MAX = 1000;
export const COMMENTS_STEP = 20;
export const COMMENTS_MAX = 200;
export const FEEDBACK_BODY_LIMIT = 8 * 1024;

export type FeedbackComment = {
  id: string;
  /** Public username, or null: then the page shows "Member {code}". */
  username: string | null;
  code: string;
  /** Written by the site's administrator. */
  team: boolean;
  stars: number | null;
  body: string;
  createdAt: string;
  mine: boolean;
  canDelete: boolean;
};

export type FeedbackState = {
  average: number | null;
  ratings: number;
  /** The viewer's own rating. */
  mine: number | null;
  /** How the viewer's comments are signed; both null when signed out. */
  username: string | null;
  code: string | null;
  total: number;
  comments: FeedbackComment[];
};

export type FeedbackAction =
  | { action: "rate"; stars: number | null }
  | { action: "comment"; body: string }
  | { action: "delete"; id: string };

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * Plain text: keeps line breaks, drops control characters and the invisible ones that
 * can reorder or hide text, and squeezes long runs of empty lines.
 */
export function cleanComment(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g, (char) => (char === "\t" ? " " : ""))
    .replace(/[^\S\n]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function parseFeedbackAction(value: unknown): FeedbackAction | null {
  if (!value || typeof value !== "object") return null;
  const input = value as Record<string, unknown>;
  if (input.action === "rate") {
    if (input.stars === null) return { action: "rate", stars: null };
    return Number.isInteger(input.stars) && (input.stars as number) >= 1 && (input.stars as number) <= 5
      ? { action: "rate", stars: input.stars as number } : null;
  }
  if (input.action === "comment" && typeof input.body === "string") {
    const body = cleanComment(input.body);
    // Counted like Postgres does, so an emoji is one character.
    return body && [...body].length <= COMMENT_MAX ? { action: "comment", body } : null;
  }
  if (input.action === "delete" && typeof input.id === "string" && UUID.test(input.id)) return { action: "delete", id: input.id };
  return null;
}

/** ?limit= → 20, 40 … 200. */
export function commentLimit(value: string | null): number {
  const limit = Number(value);
  return Number.isInteger(limit) && limit > 0 ? Math.min(limit, COMMENTS_MAX) : COMMENTS_STEP;
}
