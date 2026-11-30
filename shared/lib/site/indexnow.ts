/**
 * IndexNow: how this site tells Bing (and the other IndexNow engines: Yandex,
 * Seznam, Naver) that a page is new or changed, instead of waiting for the
 * next crawl. Bing's index also feeds ChatGPT search and Microsoft Copilot.
 *
 * ============ THE KEY IS PUBLIC ============
 * An IndexNow key is not a secret. It proves we control the host: the engine
 * fetches https://www.altair-op.com/<key>.txt and checks that the file holds
 * the same key a submission carries. It is served by
 * app/f574d2320828f9e4d1bd0b3e29e3d190.txt/route.ts, allowed through the
 * signed-out middleware and robots.txt, and used by
 * scripts/indexnow-submit.mjs (run by .github/workflows/indexnow.yml after
 * each production deploy).
 *
 * Changing the key means renaming that route folder and the constant in the
 * script; the old key file should keep answering until the next submission.
 */
export const INDEXNOW_KEY = "f574d2320828f9e4d1bd0b3e29e3d190";
export const INDEXNOW_KEY_PATH = `/${INDEXNOW_KEY}.txt`;
