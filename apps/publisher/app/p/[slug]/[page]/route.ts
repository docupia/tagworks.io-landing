import { GET as getPublishedPage } from "../route";
import { createPublicSupabaseClient } from "../../../../lib/supabase";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// /p/<username>/<page slug>. The folder is [slug]/[page] because Next.js does
// not allow two differently named dynamic folders side by side under /p
// ([slug] and [username]); here the first segment is the username.
export async function GET(request: Request, context: {
  params: Promise<{ slug: string; page: string }>;
}) {
  const { slug: username, page: slug } = await context.params;
  if (!/^[a-z][a-z0-9-]{2,29}$/.test(username)) {
    return new Response("Not found", { status: 404 });
  }
  const { data, error } = await createPublicSupabaseClient().rpc(
    "public_username_owns_page", { public_name: username, page_slug: slug },
  );
  if (error) return new Response("Unavailable", { status: 503 });
  if (data !== true) return new Response("Not found", { status: 404 });
  return getPublishedPage(request, { params: Promise.resolve({ slug }) });
}
