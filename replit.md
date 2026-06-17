# CrickConnect

A full-stack cricket networking and match management platform where players can discover each other, form teams, challenge opponents, and track stats.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string, `SESSION_SECRET` — JWT signing secret

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 (port 8080, proxied through shared proxy at /api)
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Frontend: React + Vite + Tailwind + Shadcn UI + wouter routing

## Where things live

- `lib/db/src/schema/index.ts` — Drizzle ORM table definitions (source of truth)
- `lib/api-spec/openapi.yaml` — OpenAPI contract (source of truth for API)
- `lib/api-client-react/src/generated/` — generated React Query hooks + Zod schemas
- `artifacts/api-server/src/routes/` — all Express route files
- `artifacts/crickconnect/src/pages/` — all frontend pages
- `artifacts/crickconnect/src/components/layout.tsx` — Navbar + BottomNav
- `artifacts/crickconnect/src/hooks/use-auth.tsx` — JWT auth context
- `artifacts/crickconnect/src/index.css` — dark cricket theme (greens + golds)

## Architecture decisions

- JWT auth stored in localStorage key `crickconnect_token`; set via `setAuthTokenGetter` on app init
- OTPs are logged to server stdout (no email service); check API server logs for OTP on registration
- Mutation hooks take flat params (e.g. `mutate({ teamId })`) NOT wrapped `{ params: ..., data: ... }`
- Query hooks: params are first arg (`useListPlayers({ page, limit })`) not inside `{ query: ... }`
- PlayerListResponse uses `players` field (not `users`); Team uses `logo` (not `logoUrl`)

## Product

- **Auth**: register, email OTP verify, login, forgot/reset password
- **Players**: searchable directory, full profile with batting/bowling/career stats
- **Teams**: create, join (request/accept), captain management, leave team
- **Need Players**: captains post match vacancies, players apply
- **Matches**: team challenges, accept/reject, live scoring, results
- **Leaderboards**: top batsmen, bowlers, all-rounders with city filter
- **Dashboard**: personal overview — upcoming matches, top batsmen, notifications count
- **Stats**: personal batting/bowling/career summary
- **Notifications**: real-time bell badge, mark read, type-specific icons

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- After DB schema changes: run `pnpm --filter @workspace/db run push` then `pnpm run typecheck:libs`
- After OpenAPI changes: run `pnpm --filter @workspace/api-spec run codegen` then typecheck
- Express 5 route params: use `Array.isArray(req.params.x) ? req.params.x[0] : req.params.x` then parseInt
- Never use `console.log` in server code — use `req.log` in handlers or singleton `logger` elsewhere

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
