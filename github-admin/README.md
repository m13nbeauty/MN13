# MN13 GitHub content admin

Prepared migration; do not switch the production admin until OAuth and import verification pass.

## Storage

- Public site: `m13nbeauty/MN13`, `MN13/public-content.json` plus immutable `MN13/media/content/` images.
- Complete editor data: **private** `m13nbeauty/MN13-content`, branch `main`, `content.json` and `media/`.
- Hidden courses and unconsented/hidden cases remain in the private repository; public projection whitelists fields and excludes reviewNote.
- GitHub history is persistent: removing a published item does not erase its old public commits. Publish only authorized images.
- Current migration snapshot: source revision 17, 23 courses, 4 journals, 12 public courses, no public journals. Preserve pageVisibility exactly as source.

## Required one-time setup

1. Use the MN13 owner account or the authorized MR collaborator to manage the project. Keep MN13 repositories and services separate from MR. Create private `MN13-content` and initialize branch `main`. Import the private migration bundle (kept outside this public repository).
2. Create an MN13 GitHub App with repository Contents read/write, Metadata read, no webhooks, no organization permissions. Install only on `MN13` and `MN13-content`. User authentication callback: `https://ADMIN-HOST/auth/callback`. Use the App's client ID and client secret in server-only environment variables; do not use an OAuth App with broad repo scope.
3. Deploy `github-admin/server.mjs` on a dedicated **MN13** Node 22+ web service (the authorized MR Render workspace can host this separate service). Start `node github-admin/server.mjs`, bind `$PORT`, health `/healthz`. Set ADMIN_ORIGIN, GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET. Keep a single instance to serialize saves. No database or persistent disk required. Server memory holds tokens only; after a service restart, sign in again using GitHub.
4. Verify sign-in as m13nbeauty, also verify authorized collaborator mrbusinesslab and reject any other account, test a hidden draft save, image upload, show/hide, and retry-publication recovery. The server validates the numeric account IDs 246479644 (MN13) and 274752144 (authorized MR collaborator); both must independently have push permission to both MN13 repositories and private-repository visibility/push permissions.
5. Switch the public HTML script from content.js to content-github.js and remove its backend-config.js include. Redirect old admin.html to the verified HTTPS admin origin. Do not keep the Supabase editor active after cutover (split-brain edits).
6. Re-export the latest Supabase source immediately before cutover; compare revision to 17 and reconcile newer changes before importing. Supabase is retained read-only as rollback until verified.

## Behavior

GitHub login uses state + PKCE; tokens are server-side, browser receives only a Secure/HttpOnly/SameSite cookie. POST requests require Origin and CSRF validation. The access token is refreshed when GitHub returns expiring tokens. Logout removes server session. No client secret or token is delivered to the browser.

Saves first commit to private storage with optimistic concurrency, then commit sanitized public JSON + referenced public images atomically. A public-write failure returns the saved private revision and a retry action, preventing loss or incorrect "published" confirmation. Public commits build on current main without force-pushing unrelated edits.

`npm test --prefix github-admin` runs server/auth boundary, publication filtering, image-map and concurrent-write tests. Full GitHub OAuth and production write/readback need live App configuration and are not validated by these local tests.
