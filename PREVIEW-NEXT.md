# Next.js preview — offline first

Test branch: mobile-redesign-2026. Current Railway service still serves /public/preview/ using public/Dockerfile. No Railway settings are changed by this commit.

Dedicated Dockerfile.preview builds with NEXT_PUBLIC_GAMESTORE_PREVIEW=1. Do not deploy from main or change the production service. The preview uses local empty catalogue responses, blocks API write requests, disables analytics, uses same-origin browser CSP and noindex, and refuses order submission. Existing subscription prices and IDs are unchanged; games and topups remain unavailable until a verified public-catalogue snapshot or separately approved audited read-only adapter is supplied.

Before switching the preview service: verify Next.js build, inspect all direct network paths, verify no external API requests in browser/server and no order submissions, verify robots/noindex and cart behavior. Use synthetic contact details only. Do not copy production credentials, variables, customer data or database. Configure preview root / and Dockerfile.preview only after safety checks and owner approval. Static demo remains available at /preview/.

Build has not been run by this commit. Do not treat it as a tested deployment.

## Railway launch checklist (preview service only)

- Environment: preview; existing service: easygoing-flexibility; source branch: mobile-redesign-2026.
- Stage all settings together before deployment: root directory /; RAILWAY_DOCKERFILE_PATH=Dockerfile.preview; NEXT_PUBLIC_GAMESTORE_PREVIEW=1; healthcheck /api/preview/health; no custom build/start commands overriding the Dockerfile.
- Do not add a production API URL, tokens, shared variables, database or customer data. If the deployment log does not show Dockerfile.preview and the offline checks, stop and investigate. The healthcheck must return mode preview, catalogue offline, writes disabled; when preview is disabled, the API route returns 404.
- First build runs scripts/check-preview.cjs then next build. This tests the pure local read adapter and header config, not full UI behavior or complete network isolation. Inspect logs and browser behavior after successful deployment before using it for test orders.
- Rollback: restore root /public and remove the two preview service variables, healthcheck /preview/; use the existing static Dockerfile. Do not change production.

## Read-only live catalogue stage
Owner authorized public catalogue GET integration in preview only. Build remains offline. Runtime Docker image enables PREVIEW_CATALOG_READ=1, with fixed upstream, exact path/query allowlist, no forwarded credentials, no redirects, public field projection, 3-minute bounded in-process cache, at most 30 upstream requests per rolling minute and 8 concurrent per process, 8-second timeout and 4 MiB response cap. Reviews, account, tracking, promos, orders and sitemap catalogue crawling remain disabled. Images restricted to approved CDN and known static asset paths; CSP still prevents external connect. Topup and EA pages use force-dynamic temporarily so offline build does not cache an empty catalogue. Do not merge preview-only files/settings or these temporary dynamic flags into main. Check actual data, image loading, build logs and network flow after deploy. Rollback by setting PREVIEW_CATALOG_READ=0 on preview only, or restoring prior preview commit. No production config changes.

## Preview catalogue rendering correction (pre-release audit)
Railway runtime logs reported a static-to-dynamic error on /new: the runtime adapter uses no-store fetch while build is offline. Use force-dynamic for /new, /collections/[slug], and /sale/[path] in the preview branch only. The existing 180s adapter cache and request limits are unchanged. Collection pages distinguish a confirmed 404 from temporary catalogue failure using the existing DataError component. Restore these three files from main for the interface-only release; their production ISR must not be unintentionally changed. This correction is not a production fix. Verify a new successful build and runtime logs after navigation.
