# Playwright React UI

A strict TypeScript + React + Vite + Tailwind CSS frontend for the standalone
**Playwright_APIs** FastAPI command runner. Uses React Router, Fetch, functional components, props,
state, effects, context, and reusable hooks. Authentication also uses the
FastAPI backend's `/api/auth/me` profile endpoint.

## Run on Windows

Use Node.js 22 LTS (22.13 or newer) or a current supported LTS release.

1. Configure SQL Server and JWT authentication in the backend, install its
   requirements, and start FastAPI in a separate PowerShell terminal:

   ```powershell
   Set-Location C:\AI\Python\Playwright_APIs
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
   ```

   If an older API process is already listening on 8000, restart it to load the
   standalone implementation. No Flask process is needed.

2. Start this frontend:

   ```powershell
   Set-Location C:\AI\Python\Playwright_ReactUI
   npm install
   npm run dev
   ```

3. Open **http://127.0.0.1:5173**.

Set `RUNNER_BACKEND_URL` in `.env` to the local API server.
Use:

```dotenv
RUNNER_BACKEND_URL=http://127.0.0.1:8000
```

Only React on 5173 and FastAPI on 8000 must be running. FastAPI executes commands
and handles Excel, scenarios, runs, and batches directly.
Restart Vite after changing environment settings.
Vite's development and preview servers proxy `/api/*` to `RUNNER_BACKEND_URL`.
The browser sends only `Authorization: Bearer <JWT>`. It does not contact a
separate runner session page.
JWTs are held in memory, never committed or stored in browser storage.
Seeing `http://127.0.0.1:5173/api/scenario-batches` in browser DevTools is correct:
Vite forwards that request to `http://127.0.0.1:8000/api/scenario-batches`.

## Screens

- **Login / Register:** `/login` and `/register` use the FastAPI Auth APIs.
  Registration always creates a User; choose User or Admin when signing in
  with email/password. The selected role must match the verified profile from
  `GET /api/auth/me`; authorization remains enforced by the backend.
- **Create account:** Admin-only navigation at `/users` creates either role using
  `POST /api/users` with a JWT bearer token. Backend authorization is authoritative.
  The initial administrator must already exist in the backend database.

The workspace requires login. JWTs and passwords remain in memory; refreshing
the page requires signing in again. Sign out clears the session and stops UI
polling (it does not stop commands already running). Profiles are rechecked every
minute; expired or inactive sessions return to login. FastAPI checks JWT validity
and current active database identity on every runner request. Both active roles
can use the runner; account creation remains Admin-only. A 401 response clears
the current session immediately, without replaying an execution request.
Restart FastAPI to load the JWT-authenticated runner routes.

- **Dashboard:** live command count, historical totals, success rate, recent logs,
  and navigation shortcuts. No fabricated data or demo metrics.
- **Excel commands:** Admin-only page to upload/replace workbook, export, add/edit
  commands, check rows, delete checked commands, and run checked commands. This
  is a UI restriction; the runner APIs remain available to both active roles.
- **Scenarios:** SQL library, search, add/edit/soft-delete using the signed-in email, scenario
  workbook upload, and import selected scenarios into the Excel table.
- **Scenario Run:** expandable Priority > Module > Scenario selection, latest
  status/timing/output, history links, and a read-only confirmation step.
  The module dropdown filters the current search results.
  Selection persists across filters; confirmation runs the complete selection
  (up to 1,000 scenarios). Consecutive compatible Playwright commands run
  together with `--project=chromium --headed --workers=1`; single scenarios
  use the same options. Other commands run separately. Results are tracked
  per scenario. Sorting is within each group.
- **Batches:** tracked batches with statuses, timings, expandable run tasks, and
  Excel downloads for one batch or the latest 1,000 batches. Export all is not
  limited by the search filter. Report buttons open saved Playwright HTML
  batch reports in a new tab. The Elapsed column shows batch duration.
  Expanded tasks show run status, timing, output, and
  history links without individual Report buttons. Individual run reports
  remain available on History.
- **History:** all scenario runs or a database scenario ID filter, with
  expandable full-width output rows and saved HTML report links.
- **Execution logs:** success/failure filters, search, command/output detail,
  and live output.

SQL-backed screens require FastAPI's SQL Server configuration, ODBC driver,
and existing Login, Scenarios, ScenariosRun, and ScenariosBatch tables.
Apply the backend's `migrations/001_report_paths.sql` before using this version.
The backend saves report folder paths in `ScenariosBatch.ReportPath` and
`ScenariosRun.ReportPath`. Browser report links expire after 30 minutes; reopen
them from the UI to get a new link. Preserve the generated report folders.
Batches and History use server-side pages of 25, 50, or 100 records (25 by
default). Scenario Run displays all matching scenarios without pagination. Their
column headers sort by status, start time, end time, or elapsed time.
Sort order and page boundaries can change as runs update.
SQL failures are displayed rather than replaced with sample data. Workbooks
use the documented scenario/command columns, reject formulas, and are limited
to 10 MiB uploads. Consult the backend README for validation and configuration.
The backend remains the source of truth for
selection and command execution; refreshing the frontend does not clear it.

## Validation and production preview

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm run preview
```

Preview runs at **http://127.0.0.1:4173** and uses the same local proxy.
The static `dist` build alone cannot reach the backend: a deployment server must
implement the same `/api/*` proxy routes and SPA history
fallback, or serve the application alongside the backend with equivalent routing.
Do not expose either server publicly. Both Vite servers bind only to loopback.

## Safety and persistence

This is a local, single-user command-execution application, not a hosted service.
Only run commands you trust. The UI shares FastAPI's in-memory
table and batch with all signed-in users and other open tabs; do not treat it as
an isolated runner. Run one backend worker, without auto-reload during execution.
Set backend `COMMAND_RUNNER_WORKING_DIRECTORY` to the project containing the
tools your commands need. The default is the API project directory.
Export Excel rows before shutting down the backend. Command logs persist in the
backend's new `command_runner.jsonl`; old external logs are not migrated.
SQL history persists in the existing database. Stop ends the current command and
skips remaining checked tasks; completed work is not undone.

`src/components` contains reusable presentational components, `src/pages` routed
screens, `src/state` shared runner state, `src/hooks` resource loading, and
`src/lib` the REST client and format helpers.
