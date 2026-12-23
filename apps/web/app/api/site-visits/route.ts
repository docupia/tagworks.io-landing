import { NextResponse, type NextRequest } from "next/server";
import { analyticsExclusionReason } from "@/lib/analytics-events";
import { getAccountPlan } from "@/lib/account-plan";
import { getCurrentUser } from "@/lib/current-user";
import { getDatabase } from "@/lib/database";
import { isSameOriginMutation } from "@/lib/request-security";
import {
  isCountedSitePath, isHostingApp, SITE_OWNER_COOKIE, SITE_VISITOR_COOKIE, SITE_VISITOR_MAX_AGE, siteSections,
  validVisitorId, validVisitPath,
} from "@/lib/site-visits";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const response = new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  if (!isSameOriginMutation(request) || analyticsExclusionReason(request.headers)) return response;

  const body = await request.json().catch(() => null) as { path?: unknown } | null;
  // A tab opened before this field existed sends no path: it counts for the site only.
  const path = body ? validVisitPath(body.path) : "/";
  if (!path || !isCountedSitePath(path)) return response;

  const cookie = {
    httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "lax" as const,
    path: "/", maxAge: SITE_VISITOR_MAX_AGE,
  };
  if (request.cookies.has(SITE_OWNER_COOKIE)) {
    response.cookies.set(SITE_OWNER_COOKIE, "1", cookie);
    return response;
  }

  const existing = validVisitorId(request.cookies.get(SITE_VISITOR_COOKIE)?.value);
  const visitor = existing ?? crypto.randomUUID();
  try {
    const user = await getCurrentUser();
    if (user && (await getAccountPlan(user.id)).superAdmin) {
      response.cookies.set(SITE_OWNER_COOKIE, "1", cookie);
      return response;
    }
    // Members use /hosting as an app, not as a public page.
    if (user && isHostingApp(path)) return response;
    await getDatabase()`select public.record_site_visit(${visitor}::uuid)`;
  } catch (error) {
    // Counting must never break the page; report and carry on.
    console.error("Could not record site visit", error);
    return response;
  }
  response.cookies.set(SITE_VISITOR_COOKIE, visitor, cookie);
  try {
    // Fails until migration 202612230001 is applied; the site-wide count above still works.
    for (const section of siteSections(path)) {
      await getDatabase()`select public.record_site_section_visit(${visitor}::uuid, ${section})`;
    }
  } catch (error) {
    console.error("Could not record section visit", error);
  }
  return response;
}
