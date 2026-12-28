# Running DevWorkspace

## Public portfolio preview

Vercel builds the frontend with `DW_PREVIEW=1`. The preview uses browser storage and a sample dataset. Team and client views simulate roles in the same browser. No sign-in or shared database is provided at the public URL. The Vercel API handler only serves the sample route.

## Signed-in review demo

Use a fresh checkout on a local machine as a non-root user. Install Node 24.14.0, pnpm 10.18.1, OpenSSL and PostgreSQL server tools (17 or later). Put `initdb`, `postgres` and `pg_ctl` on PATH. Leave ports 55432, 3001 and 8443 free. Leave DW_PREVIEW unset. Do not use a production shell, an existing database or real customer data.

From the repository root run the following commands.

```sh
pnpm --dir backend install --frozen-lockfile
pnpm --dir backend build
npm ci --prefix frontend
npm --prefix frontend run build
cd backend
node scripts/demo-run.mjs
```

The launcher creates an isolated PostgreSQL cluster, applies the project's SQL migrations, starts NestJS and serves the built React pages through a local HTTPS proxy. The locally generated certificate is self-signed. No system trust settings are changed.

1. Use two separate browser profiles. Open [the local login](https://localhost:8443/login) in each.
2. Read the generated team and client sign-ins from `backend/.local/demo-users.json`. Never publish this file or the local environment files. No shared default password is provided.
3. Sign in with the team account and open the studio link printed by the launcher. Add one team-only note and one shared note.
4. Sign in with the client account in the other profile and open the client link. Only the shared note should appear. Comment, approve the version and reload the studio page.
5. Press Ctrl+C to stop. On restart the data persists. Use `node scripts/demo-run.mjs --fresh` to create another pair of accounts and a new review without deleting prior records.

### Browser verification

From the backend directory, stop the interactive demo before running these commands.

```sh
pnpm exec playwright install chromium
node scripts/demo-run.mjs --test
```

The test uses two browser contexts and a second client tab. It checks separate home pages, both protected image reads, note filtering in the UI and API, rejection of a client using the studio principal, stale decisions, the exact version and digest, and persisted results. It creates a new fixture and stops the local servers when finished.

### Scope

Account creation, invitation acceptance, permissions, feedback and approvals use the product API and PostgreSQL. The fixture reads verification messages from the isolated local outbox instead of sending mail. Only the bundled dashboard image is available through a read-only storage adapter. User uploads, scanning, background delivery, real email and multi-host deployment are outside this demo.

## Hosting the full application

The existing Render blueprint and legacy seed and startup scripts are experimental. Do not run the local launcher or its fixture seeder in production. A hosted installation needs a separate migration step, restricted runtime roles, managed secrets, private versioned storage, processing and delivery workers, and a same-origin gateway for the authenticated API. Setting BACKEND_URL alone does not change the Vercel preview. Keep the public demo separate until these services are configured and verified.

## Invitation-only review service

Use a separate disposable Docker web service with the repository root as context and `Reviewer.Dockerfile`. Do not apply the legacy render.yaml. Leave Vercel unchanged. Use one instance, no volume and no production credentials. Only the gateway port (default 10000) should receive traffic, behind an HTTPS terminator preserving the original Host. Configure the readiness path as `/healthz`.

- Set REVIEW_ORIGIN to the exact external HTTPS origin without a trailing slash, or use the service-provided RENDER_EXTERNAL_URL.
- Set STUDIO_CODE and CLIENT_CODE as separate private environment secrets. Generate each independently with `openssl rand -hex 24`. Do not paste them into commits, logs, URLs or screenshots.
- Open the service root with the studio code. Leave an internal note and a shared note. In a separate browser profile, enter the client code, check the shared note and approve. Reload the studio page. Access through the gateway expires after an hour. Use separate profiles because both roles use the same cookie names.
- One service hosts one shared exercise. Use fictional notes only. Recreate the container with fresh codes between reviewers. Replacing the container discards the database. Remove the service to shut it down.

The gateway exposes the two review screens only. Navigation to other app screens, uploads, registration, email and other workspace operations are outside this exercise. The image is a bundled read-only sample. The local certificate is internal. Never publish the development server, API or PostgreSQL ports.

For local verification use the signed-in demo prerequisites and run `node scripts/demo-run.mjs --test --reviewer` from backend with port 9443 free. This tests the gateway over local TLS. Verify the deployed HTTPS edge separately before sharing.
