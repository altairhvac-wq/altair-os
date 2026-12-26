# PWA and offline behaviour

**Altair OS is installable. It is not offline-capable.** Those are different
things, and the gap between them is deliberate.

This document exists because "it's a PWA" is routinely read as "it works
offline", and the next person to touch `public/sw.js` needs to know which one
was chosen and why.

## What exists

| Piece | Where | What it does |
| --- | --- | --- |
| Web app manifest | `app/manifest.ts` | name, icons, `display: standalone`, `id: /`, a start address of `/` with a sender mark — makes the app installable. The HVAC Lab has a second one (see "Two installable apps") |
| Service worker | `public/sw.js` | 15 lines. `skipWaiting`, `clients.claim`, and a `fetch` handler that does `respondWith(fetch(event.request))` |
| Registration | `shared/components/pwa/PwaServiceWorkerRegistration.tsx` | registers the worker |
| Connectivity signal | `shared/hooks/useConnectivityStatus.ts` | reflects `navigator.onLine`, plus a brief `justReconnected` flag |
| Field banner | `shared/components/technician/TechnicianConnectivityBanner.tsx` | tells a technician they are offline |

## Two installable apps (2026-12-25)

The owner asked for a download button, then for "two different types of install.
One for the business software and one for the HVAC Lab". Both are the same
website and the same service worker; they differ only in the manifest a page
links.

| App | Manifest | Identity (`id`) | Reach (`scope`) | Opens on | Icon |
| --- | --- | --- | --- | --- | --- |
| Altair Operating System (the business software) | `app/manifest.ts`, served at `/manifest.webmanifest` | `/` | `/` | `/` (the dashboard when signed in) | dark ground, `public/icons/icon.svg` |
| Altair HVAC Lab | `app/hvac-lab.webmanifest/route.ts`, installed from `lab.altair-op.com` | `/hvac-lab` | `/hvac-lab` | `/hvac-lab` | gold ground, `public/icons/lab-icon.svg` |

- A browser offers the app whose manifest the page links. Pages under
  `/hvac-lab` spread `LAB_APP_METADATA` (`shared/lib/site/lab-app.ts`) into
  their metadata, which replaces the site's manifest link, Home Screen title and
  touch icon. Every other page links the site's manifest.
- So the Lab app installs from a Lab page and the software's from anywhere else
  (`/app`, `/install`). `InstallAppButton` (`shared/components/pwa/`) installs
  in place only when the page offers that app; otherwise it is a link to that
  app's install page. The Lab app's install page is on its own address: see
  "The Lab app has its own address" below.
- Do not change either `id`. It is what makes an installed copy the same app
  after an update.
- Counting (Platform > Analytics): each start address carries a sender
  (`lab-app`, `software-app`). The Lab app also sends `lab-app-launch`,
  `lab-app-press-<place>`, `lab-app-installed` and `lab-app-<step>`, shown on
  the HVAC Lab tab; the software's sends `app-open-software`,
  `install-software-<place>` and `install-software-done`.
- `install-app-store.ts` takes over the browser's install offer and is imported
  by public pages only. `running-app.ts` (which app this window is) is safe on
  every page.
- Not verified on real devices as of 2026-12-26: nothing here can press the
  browser's own Install box. What is verified, in real Chrome on a clean normal
  profile, is that Chrome sends its install offer on these pages and that the
  buttons pick it up. A Playwright default context counts as private mode and
  never gets the offer; use `launchPersistentContext` with `channel: "chrome"`.

The Lab app opens on its own front (a title screen, a board of units), not on the website: see
[`hvac-lab-app-game.md`](./hvac-lab-app-game.md).

### The Lab app has its own address (2026-12-26)

The software's app reaches the whole site (`scope: "/"`; its pages sit at about
30 top-level addresses, so it cannot be narrower). A browser that has an app
installed treats every page inside its reach as part of it and sends no install
offer there. So with both manifests on `www.altair-op.com`, anyone who installed
the software first could never install the Lab in that browser; the owner hit
this on their own PC. Google's guide ("Building multiple PWAs on the same
domain") describes the same thing and recommends one address per app.

The installed Lab therefore lives on `lab.altair-op.com`. It is the same
deployment; only the host differs. The rules are in
`shared/lib/site/lab-app-host.ts`, applied in `middleware.ts` before any session
work, and asserted by `scripts/verify-lab-app-host.mjs`.

| Asked for | On `lab.altair-op.com` | On `www.` / `app.` / the bare domain |
| --- | --- | --- |
| `/` | sent to `/hvac-lab` on the Lab address | unchanged |
| `/hvac-lab` and below, `/hvac-lab.webmanifest` | served | served (the Lab page people find in search stays on `www.`) |
| `/hvac-lab/app` (the install page) | served; its canonical address is here | sent to the Lab address |
| `/_next/*`, `/api/*`, files | served | unchanged |
| anything else | sent to the same path on `www.` | unchanged |

- The Lab address serves the Lab and nothing else on purpose. If it served the
  rest of the site it would link the software's manifest there too and the two
  apps would collide again on the new address. It has no sign-in.
- A preview deployment has no Lab address, so there the install page stays in
  place and the buttons work as they did before.
- Local pair: `localhost:3000` and `lab.localhost:3000` (browsers send any
  `.localhost` name to this machine). Leaving the Lab address locally goes to
  `www.localhost:3000`, because the local server takes `localhost` and
  `127.0.0.1` for its own name and would shorten that redirect into a loop.
- The framework's in-page link fetches cannot follow a redirect to another
  address. The request boundary answers those with an empty 204, which makes
  the framework load the page the ordinary way; that request is redirected.
  It tells the two apart by `Sec-Fetch-Dest` being present and `Accept` not
  asking for `text/html`. The destination label alone is wrong here: the
  service worker passes every page load through its own `fetch`.
- Links to the install page from the main site are plain `<a>` links
  (`LabAppLink`, and `InstallAppButton` for the Lab), never in-page route
  changes. After the page loads they point straight at the Lab address.
- Each address has its own browser storage. Lab progress earned on the website
  does not show in the app (the install page says so), and the owner's "do not
  count this browser" mark is carried across in the link
  (`shared/components/pwa/lab-install-place.ts`).
- Lab pages on `www.` still link the Lab's manifest, so copies installed from
  the main site before this change keep working and updating.
- Going live needs the address to exist first: add `lab.altair-op.com` to the
  Vercel project and a `lab` DNS record at Cloudflare. Merge only after it
  answers, or the Lab's install buttons lead nowhere.

## What does not exist

There is no app-shell cache, no cached data, no offline read, no offline
mutation queue, no outbox, no background sync, and no conflict resolution.
Nothing is written to IndexedDB. The hook says so itself — "Not a sync engine"
— and the worker says so: "Network-only — does not cache app or customer data."

Offline, the app does not load. A mutation attempted as the connection drops
fails with a network error and is not retried or queued; the user sees the
failure and retries by hand.

## Why network-only is the right default here

Altair is multi-tenant, and a cache is a place tenant data can outlive the
session that fetched it. A cached dashboard is a company's revenue, customer
list and job schedule sitting in the browser profile of whatever device
installed the app — a shared laptop in an office, a technician's personal
phone. `clear-site-data` on sign-out does not reach a service worker cache
unless someone remembers to clear it there too.

So the caching question is not "would offline be nice" — it would — but "which
data, scoped to which company, evicted on what event". Until that has an answer,
caching nothing is the safe default and the one in force.

## If offline support is added later

The load-bearing requirements, in the order they bite:

1. **Scope every cache entry to a company id**, and delete the whole cache on
   sign-out and on company switch. A response cached under one tenant must be
   unreachable from another.
2. **Never cache a mutation response**, and never serve a stale read where the
   user could act on it as if current — a stale invoice balance is a wrong
   payment.
3. **An offline mutation queue needs idempotency keys**, not just retry.
   `record_invoice_payment_atomic` already takes `p_idempotency_key`; a queue
   without one turns a flaky connection into duplicate payments.
4. **Decide conflict behaviour explicitly** — last-write-wins is a decision, not
   a default. `p_expected_updated_at` on the same RPC is the existing optimistic
   concurrency check and is the pattern to follow.
5. **Version the cache** so a deploy cannot serve a stale shell against a new
   API.

`scripts/verify-pwa-offline.mjs` asserts the current state so a caching worker
cannot land silently. It is a reminder to make these decisions, not a
prohibition — update it in the same change that adds the caching.
