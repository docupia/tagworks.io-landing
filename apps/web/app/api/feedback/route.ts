import type { NextRequest } from "next/server";
import { ApiError, apiErrorResponse, PRIVATE_HEADERS, readJsonBody } from "@/lib/api-http";
import { getCurrentUser } from "@/lib/current-user";
import { getDatabase } from "@/lib/database";
import { commentLimit, FEEDBACK_BODY_LIMIT, parseFeedbackAction, type FeedbackState } from "@/lib/feedback";
import { isFeedbackPage } from "@/lib/feedback-pages";
import { isSameOriginMutation } from "@/lib/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Comments and ratings. The page itself is rendered without them; the browser asks here
// once the section comes near the screen, so crawlers don't cost a database query.

function target(request: NextRequest) {
  const page = request.nextUrl.searchParams.get("page");
  if (!isFeedbackPage(page)) throw new ApiError(404, "Unknown page.");
  return { page, limit: commentLimit(request.nextUrl.searchParams.get("limit")) };
}

async function state(page: string, viewer: string | null, limit: number) {
  const [row] = await getDatabase()<{ result: FeedbackState }[]>`
    select public.feedback_get(${page}, ${viewer}::uuid, ${limit}) as result`;
  if (!row) throw new ApiError(503, "Feedback is temporarily unavailable.");
  return Response.json({ ...row.result, signedIn: viewer !== null }, { headers: PRIVATE_HEADERS });
}

export async function GET(request: NextRequest) {
  try {
    const { page, limit } = target(request);
    const user = await getCurrentUser().catch(() => null);
    return await state(page, user?.id ?? null, limit);
  } catch (error) {
    return apiErrorResponse(error);
  }
}

/** Rate, comment or delete; answers with the page's new state. */
export async function POST(request: NextRequest) {
  try {
    if (!isSameOriginMutation(request)) throw new ApiError(403, "Cross-site request refused.");
    const { page, limit } = target(request);
    const user = await getCurrentUser();
    if (!user) throw new ApiError(401, "Log in to rate or comment.");
    const input = parseFeedbackAction(await readJsonBody(request, FEEDBACK_BODY_LIMIT));
    if (!input) throw new ApiError(400, "Invalid feedback.");
    const sql = getDatabase();
    if (input.action === "rate") {
      await sql`select public.feedback_rate(${user.id}::uuid, ${page}, ${input.stars}::integer)`;
    } else if (input.action === "delete") {
      await sql`select public.feedback_delete_comment(${user.id}::uuid, ${input.id}::uuid)`;
    } else {
      try {
        await sql`select public.feedback_comment(${user.id}::uuid, ${page}, ${input.body})`;
      } catch (error) {
        if ((error as { code?: string }).code === "TW429") throw new ApiError(429, "Too many comments. Try again in a few minutes.");
        throw error;
      }
    }
    return await state(page, user.id, limit);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
