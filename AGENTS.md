<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## API integration rule: avoid duplicate calls

React Strict Mode runs mount effects twice in development, and `trailingSlash: true`
makes the dev server `308`-redirect proxied `/api/v1/...` paths to a trailing-slash
URL. Together these used to make every endpoint fire twice on page load. Keep these
guards when adding API-backed features:

- Call the backend only through `api.get` / `api.post` in `src/lib/api.ts`.
  `api.get` dedupes identical GET requests that overlap in time, so two callers of
  the same URL share one network request. Do not call `fetch` directly.
- When adding a Redux `createAsyncThunk` fetcher, add a `condition` that skips the
  dispatch while the same key (year, month, tab id, page, ...) is already loading.
  See `fetchMonthlyExpenses` and `fetchDailyExpenses`.
- Keep `skipTrailingSlashRedirect: true` for development in `next.config.ts`.
