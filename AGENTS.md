# Repository Instructions — Clubinho NIB Frontend

## Scope

These instructions apply to the entire `clubinhonib-app` repository.

## Mandatory Source of Truth

Before modifying any source, test, configuration, or documentation file, read and comply with:

- [`docs/CLUBINHO_FRONTEND_BEST_PRACTICES.md`](docs/CLUBINHO_FRONTEND_BEST_PRACTICES.md)
- the applicable domain document under `docs/`.

The frontend best-practices document is the canonical detailed guide. This file is the always-loaded entrypoint and does not replace it.

## Repository Context

- Application: Clubinho NIB frontend.
- Stack: React 19, strict TypeScript, Vite, React Router, Material UI/Emotion, Redux Toolkit, Axios, TanStack Query in selected features, React Hook Form/Yup, and Playwright (unit rules in Node plus real-browser flows).
- Backend contract: sibling repository `../clubinhonib-api`.
- User-facing language: Portuguese. Engineering documentation and code identifiers: English.

## Non-Negotiable Rules

1. Use `src/config/axiosConfig.ts` for every HTTP operation. Do not duplicate Axios instances, authentication headers, token refresh, or global error handling.
2. Keep domain code under `src/features/<feature>/`; shared UI under `src/components/common/`; routed composition under `src/pages/`.
3. Choose one owner per state value: local React state, Redux, or TanStack Query. Do not mirror the same server response across them.
4. TanStack Query keys must include every result-changing filter; mutations must invalidate or update only related queries; `QueryClient` instances must be stable.
5. Components must not call Axios directly or own backend business rules.
6. NEVER use `any` under any circumstances. Always define explicit input DTOs (request payloads/params) and output DTOs (response contracts) for every API integration and operation. ALWAYS use enums for roles, statuses, weekdays, domain options, and finite sets (never magic strings).
7. ALWAYS create dedicated files for `types` (`types.ts` or `types/` files) and `constants` (`constants.ts`) — never declare types, interfaces, magic numbers, or hardcoded config constants inline inside components, hooks, or pages.
8. ALWAYS create dedicated `utils` / helper files (e.g., `src/features/<feature>/utils.ts` or `src/utils/`) for reusable pure functions, formatters, and data transformations instead of duplicating logic inline inside components, hooks, or pages.
9. Reuse Material UI, shared components, route guards, and the global error pipeline before creating alternatives.
10. Every screen and interaction must be mobile-first, keyboard-accessible, and usable with 44 × 44 px touch targets.
11. The API is the authorization authority. UI guards do not replace backend checks for admin, coordinator, teacher, club, or child access.
12. Never log or persist tokens or unnecessary personal data about children, guardians, teachers, coordinators, or families.
13. Every behavior change requires tests. Bug fixes require a regression test.
14. Update the applicable domain documentation when a flow or contract changes.
15. Do not modify environment, Amplify, CloudFormation, or deployment files unless explicitly requested.
16. Preserve unrelated user changes and keep the final diff limited to the requested outcome.
17. Every rendered component created or edited must expose a stable, descriptive `data-testid` for Playwright. Also tag critical or ambiguous controls, overlays, and loading/empty/error states. Use kebab-case domain/component/element names; never derive selectors from translated copy, CSS classes, array indexes, random values, or React-generated IDs. Use the HTML `id` attribute only for unique document identity and accessibility relationships (`label`, `aria-labelledby`, `aria-describedby`).

## Required Implementation Workflow

1. Inspect the current code, the relevant domain documentation, and the complete affected flow.
2. Verify the endpoint and DTO contract in the NestJS API.
3. Search for reusable components, hooks, types, query keys, and utilities.
4. Implement the smallest cohesive change with loading, empty, success, error, and permission states.
5. Add or update tests and documentation.
6. Run the mandatory pre-push verification below (unit tests, type-check, lint, and Prettier) locally after every change, before committing/pushing, and inspect the final diff.

When existing code conflicts with the canonical guide, do not spread the inconsistency and do not perform an unrelated mass refactor. Apply the standard within scope and report remaining debt.

## Running tests and heavy checks (CPU and RAM limits)

Tests, type-check, lint, build, Playwright and the dev servers started for them can freeze the developer's machine. **Every** such command MUST run limited in CPU and RAM, one process at a time:

```bash
LIMIT="nice -n 19 systemd-run --user --scope -q -p MemoryMax=3G -p CPUQuota=200%"
$LIMIT env NODE_OPTIONS='--max-old-space-size=2048' npx playwright test e2e/flows/<spec>.ts --project=chromium --workers=1 --trace off
```

- Playwright: always `--workers=1 --trace off`. Jest: always `--maxWorkers=1` (or `--runInBand`). Never run suites in parallel.
- Put a `timeout` on long runs and prefer the narrowest target (one spec, `-t "name"`) before the full suite.
- A secondary API or app started only for a test run (for example a `fake` AI instance on another port) is also started under `$LIMIT`, and stopped when the run ends.
- If `systemd-run` is unavailable, fall back to `nice -n 19` + `taskset -c 0,1` + `NODE_OPTIONS=--max-old-space-size=2048`.
- Do not skip the limits "just this once": an unlimited run is what freezes the machine.

## Mandatory pre-push verification (do not break the workflows)

After **every** change, and **before** committing/pushing, run all four checks locally — the same ones the GitHub Actions workflows run — so the push does not break CI. Run them one at a time, under the CPU/RAM limits in the section above (`$LIMIT` + `NODE_OPTIONS='--max-old-space-size=2048'`):

```bash
npm run test:unit
npm run type-check
npm run lint
npx prettier --check "src/**/*.{ts,tsx,js,jsx,css,json}" "e2e/**/*.{ts,tsx,js}" "scripts/**/*.{js,mjs}"
```

- **Prettier caveat:** the repository already has 675 pre-existing files that do not match the Prettier style, so the full `--check` above is expected to report those. The rule is: **do not introduce any new Prettier error in the files you changed** — verify your changed files are clean (e.g. run the same `--check` scoped to them, or format only them) and do not mass-reformat unrelated files.
- **E2E is not required locally by default** (`npm run test:e2e` needs the app and the API running locally and is complicated in Actions); run it only when the change touches flows it covers or when explicitly requested.
- Additional checks when relevant to the change: `npm run check:test-ids` and `npm run build`.

A change is incomplete — and must not be pushed — if unit tests, type-check, or lint fail, or if it introduces a new Prettier error in a changed file.
