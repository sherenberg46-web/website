# Next.js preview — offline first

Test branch: mobile-redesign-2026. Current Railway service still serves /public/preview/ using public/Dockerfile. No Railway settings are changed by this commit.

Dedicated Dockerfile.preview builds with NEXT_PUBLIC_GAMESTORE_PREVIEW=1. Do not deploy from main or change the production service. The preview uses local empty catalogue responses, blocks API write requests, disables analytics, uses same-origin browser CSP and noindex, and refuses order submission. Existing subscription prices and IDs are unchanged; games and topups remain unavailable until a verified public-catalogue snapshot or separately approved audited read-only adapter is supplied.

Before switching the preview service: verify Next.js build, inspect all direct network paths, verify no external API requests in browser/server and no order submissions, verify robots/noindex and cart behavior. Use synthetic contact details only. Do not copy production credentials, variables, customer data or database. Configure preview root / and Dockerfile.preview only after safety checks and owner approval. Static demo remains available at /preview/.

Build has not been run by this commit. Do not treat it as a tested deployment.
