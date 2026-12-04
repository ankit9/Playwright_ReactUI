# Playwright React UI

A strict TypeScript + React + Vite + Tailwind CSS frontend for the existing local **Playwright_ui**
Flask command runner. Uses React Router, Fetch, functional components, props,
state, effects, context, and reusable hooks. No backend files are changed.

## Run on Windows

Use Node.js 22 LTS (22.13 or newer) or a current supported LTS release.

1. Start the existing Flask application in a separate PowerShell terminal:

   ```powershell
   Set-Location C:\AI\Python\Playwright_ui
   .\.venv\Scripts\python.exe web_app.py
   ```

   If it is already running on port 8765, leave it running.

2. Start this frontend:

   ```powershell
   Set-Location C:\AI\Python\Playwright_ReactUI
   npm install
   npm run dev
   ```

3. Open **http://127.0.0.1:5173**.

Set `RUNNER_BACKEND_URL` in `.env` to the local API server.
For the FastAPI proxy, use:

```dotenv
RUNNER_BACKEND_URL=http://127.0.0.1:8000
RUNNER_SESSION_URL=http://127.0.0.1:8765
```

Both the FastAPI proxy and the Flask runner must be running. FastAPI forwards
API requests to Flask; it does not replace the runner. Its `RUNNER_URL` must
point to the same Flask instance as `RUNNER_SESSION_URL`.
To connect directly to Flask, set both URLs to `http://127.0.0.1:8765`.
Restart Vite after changing environment settings.
Vite's development and preview servers proxy `/api/*` to `RUNNER_BACKEND_URL`.
`/runner-session` proxies the Flask page at `RUNNER_SESSION_URL` (default
`http://127.0.0.1:8765`) so the frontend can obtain
the existing per-process `runner-token`; API requests send `X-Runner-Token`.
A rejected token is refreshed once after a backend restart. Tokens are held
in memory, never committed or stored in browser storage.

## Screens

- **Dashboard:** live command count, historical totals, success rate, recent logs,
  and navigation shortcuts. No fabricated data or demo metrics.
- **Excel commands:** upload/replace workbook, export, add/edit commands, check
  rows, delete checked commands, run checked commands, and stop active execution.
- **Scenarios:** SQL library, search, add/edit/soft-delete with actor name, scenario
  workbook upload, and import selected scenarios into the Excel table.
- **Scenario Run:** expandable Priority > Module > Scenario selection, latest
  status/timing/output, history links, and a read-only confirmation step.
  Filtering preserves hidden selections; confirmation runs the complete selection.
- **Batches:** tracked batches, statuses, timings, and expandable linked runs.
- **History:** all scenario runs or a database scenario ID filter.
- **Execution logs:** success/failure filters, search, command/output detail,
  and live output.

SQL-backed screens require the original backend's SQL Server configuration,
ODBC driver, and database migrations. SQL failures are displayed rather than
replaced with sample data. The existing workbook formats and server-side
validation remain unchanged. The backend remains the source of truth for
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
implement the same `/api/*` and `/runner-session` proxy routes and SPA history
fallback, or serve the application alongside the backend with equivalent routing.
Do not expose either server publicly. Both Vite servers bind only to loopback.

## Safety and persistence

This is a local, single-user command-execution application, not a hosted service.
Only run commands you trust. The UI shares the original backend's in-memory
table and batch with other open tabs; do not treat it as an isolated runner.
Export Excel rows before shutting down the backend. Logs and SQL history follow
the original backend's persistence rules. Stop ends the current command and
skips remaining checked tasks; completed work is not undone.

`src/components` contains reusable presentational components, `src/pages` routed
screens, `src/state` shared runner state, `src/hooks` resource loading, and
`src/lib` the REST client and format helpers.
