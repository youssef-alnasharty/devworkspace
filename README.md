# DevWorkspace

[**Open the live demo**](https://devworkspace-five.vercel.app/login) · [Product tour](https://devworkspace-five.vercel.app/) · [Dashboard source](frontend/src/pages/workspace/dashboard/page.jsx)

A bilingual workspace for creative agencies. Track a client project from its next milestone to the files awaiting review, with Arabic and English layouts.

[![DevWorkspace dashboard with project progress, upcoming milestones, tasks and review activity](dashboard-preview.jpg)](https://devworkspace-five.vercel.app/login)

## Explore the demo

1. Open the demo. If the sign-in screen appears, use **Quick Demo Account** and select **Auto-fill**, then **Sign in**.
2. Compare milestones with assigned tasks and open a project from the dashboard.
3. Filter the Projects list by client, switch between grid and list views, then open Review Center.
4. Select **العربية** to see the right-to-left layout. Reload to check the saved preference.

The hosted preview uses [sample data](frontend/api/index.js) in memory. Changes can reset or be visible to other visitors. Use fictional data only. The separate development backend is documented below.

## Engineering notes

- The React dashboard uses components for tasks, progress bars and review activity. Independent requests can fail separately so the rest of the dashboard stays usable.
- [The shared shell](frontend/src/app/Doc.jsx) handles session checks, navigation and language controls. Some older pages still use HTML templates and page scripts.
- The hosted API generates dates relative to today. The [API tests](demo.test.mjs) cover milestone scoping, task completion, activity and progress updates.

## Local development

Use Node.js 20 or newer and pnpm. See [setup notes](START_HERE.md) and [deployment settings](DEPLOYMENT.md) before configuring an isolated local environment. Keep credentials outside the repository.

From the repository root run `node --test demo.test.mjs` for the sample API tests. For the full development stack, start the local services and API in one terminal.

```sh
cd backend
pnpm install
pnpm native:up
pnpm dev
```

Start the frontend in another terminal.

```sh
cd frontend
npm ci
npm run dev
```

Open [the local app](http://localhost:5199). Run `npm run build` in `frontend/` to check the production bundle.

<details>
<summary>Workspace, project and client routes</summary>

### 1. Core Workspace (`./frontend/workspace`)
- `/workspace/dashboard`: Executive KPI widgets, active projects, tasks, and activity feed.
- `/workspace/projects`: Client project portfolio, status filtering, and creation modal.
- `/workspace/clients`: Client accounts CRM and primary contact cards.
- `/workspace/client`: Deep client profile, contacts, and linked projects.
- `/workspace/team`: Team roster, role selection (Owner, Manager, Member, Approver), and invitations.
- `/workspace/settings`: Org settings, timezone, and brand logo upload via ClamAV staging.
- `/workspace/account`: Personal profile, active sessions with IP/user-agent parsing, avatar upload.
- `/workspace/my-tasks`: Personal cross-project task queue.
- `/workspace/notifications`: Inbox, read/unread filters, and notification preferences.
- `/workspace/documents`: OrbitSpace document list and creation modal.
- `/workspace/document`: Collaborative rich-text editor with structured JSON schema.
- `/workspace/reviews`: Review center and cross-project approval queue.
- `/workspace/reports`: Delivery metrics, task throughput, and milestone pacing.
- `/workspace/audit`: Append-only compliance audit trail.

### 2. LaunchFlow Project Delivery (`./frontend/project`)
- `/project/project`: Project overview, health indicator, and client update publishing.
- `/project/project-tasks`: Interactive task board, column moves, checklists, and assignments.
- `/project/project-task`: Detailed task view, checklists, and internal comment threads.
- `/project/project-milestones`: Milestone timeline, target dates, and deliverable linkages.
- `/project/project-files`: Quarantined asset vault with ClamAV staging scanning.
- `/project/project-deliverables`: Deliverable versions management and review cycles.
- `/project/project-review`: Proofly review canvas, image/PDF previews, and pin annotations.
- `/project/project-access`: Member roles and client approver/reviewer grants.
- `/project/project-discussions`: Threaded internal discussions.
- `/project/project-activity`: Detailed project audit timeline.

### 3. Client Portal (`./frontend/portal`)
- `/portal/portal-projects`: Client project directory.
- `/portal/portal-project`: Curated client milestones and shared files.
- `/portal/portal-deliverables`: Shared deliverables and exact-version review statuses.
- `/portal/portal-review`: Client review workspace, pin annotations, and formal approval recording.
- `/portal/portal-updates`: Aggregate client updates feed.
- `/portal/portal-account`: Client profile and active sessions.
- `/portal/portal-notifications`: Client notifications center.

---

</details>
