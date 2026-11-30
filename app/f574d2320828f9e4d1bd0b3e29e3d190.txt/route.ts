import { INDEXNOW_KEY } from "@/shared/lib/site/indexnow";

/**
 * The IndexNow key file (shared/lib/site/indexnow.ts): Bing fetches this to
 * confirm a URL submission came from the site's owner. The body is the key
 * and nothing else. Public by design; static, so it costs nothing to serve.
 */
export const dynamic = "force-static";

export function GET() {
  return new Response(INDEXNOW_KEY, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=3600",
    },
  });
}
