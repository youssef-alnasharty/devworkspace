# DevWorkspace

[Run the signed-in team and client demo locally](DEPLOYMENT.md#signed-in-review-demo) · React, NestJS and PostgreSQL


[Open the demo](https://devworkspace-five.vercel.app/login) · [Product overview](https://devworkspace-five.vercel.app/) · [Review logic](frontend/src/model.js)

An English and Arabic project workspace for creative agencies. Assign tasks, collect feedback at specific points on an image, and record which version the client approved.

![Workspace overview](dashboard-preview.jpg)

## Try a review cycle

1. Open **Review center**, choose **Master Edit Cut** and select **View as client**.
2. Tap a point on the artwork, add a note and select **Request changes**.
3. Select **Return to team**. Use **Upload revision** to attach a sample PNG, JPEG or WebP image up to 5 MB.
4. Choose **View as client** and approve the new version. Reopen the previous version to see its original feedback.
5. Switch to **العربية** and reload. Change task status and compare the project progress in Reports.

The portfolio preview simulates both roles in one browser. It uses fictional seed data and saves changes and images locally in IndexedDB. Use sample files only. Reset from Settings. No invitation emails, external sharing, real billing or authenticated client accounts are involved in this preview.

## Run locally

From the repo root, use Node 24 and run the model tests and preview build.

```sh
node --test demo.test.mjs
cd frontend
npm ci
DW_PREVIEW=1 npm run build
npm run preview
```

Open [the preview](http://localhost:5200/login). The Vercel preview uses the same build flag. The [sample endpoint](frontend/api/index.js) returns a fresh dataset. Local preview can initialize without a serverless runtime.

## Full application

The [backend](backend/README.md) contains the separate NestJS API, Prisma/PostgreSQL data layer, worker and versioned review services. The original frontend build without DW_PREVIEW uses that application and requires its own infrastructure. See [deployment notes](DEPLOYMENT.md). Run migrations separately and provide distinct API and identity role URLs, a private mail key and an authentication secret. Never use preview roles for authorization.

## Browser checks

Build the portfolio preview first. With the backend development dependencies and Playwright Chromium installed, run `node preview.e2e.mjs` from the repository root. The test uses the built pages with private browser storage, uploads a synthetic image, requests changes as a client, approves the next version, reopens earlier feedback and checks routes in both languages. Set `CHROMIUM_PATH` for a custom browser executable.

### Review checks

In the local preview, add a **Team only** note, switch to the client and check that its text and pin are absent. Use **Compare versions** to inspect an earlier revision beside the selected one. Only the latest open version accepts pins or decisions. Approving from one tab and submitting from a stale tab should offer **Reload latest**. The demo simulates visibility within one browser profile. Use fictional data only.

For the full application, run the following from the repository root using Node 24.14.0 and pnpm 10.18.1.

```sh
pnpm --dir backend install --frozen-lockfile
pnpm --dir backend build
pnpm --dir backend check
npm ci --prefix tools/feedback-check
npm test --prefix tools/feedback-check
```

The SQL checks use a disposable PGlite database and synthetic records. They verify query counts and portal filtering independent of external services. Live session, RLS, storage and network behavior require the separate Phase 5 environment. The review workflow runs on pull requests or manual dispatch and has no deployment step.
