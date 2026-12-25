# Claude Project Instructions — Clubinho NIB Frontend

Read and comply with [`AGENTS.md`](AGENTS.md), [`docs/CLUBINHO_FRONTEND_BEST_PRACTICES.md`](docs/CLUBINHO_FRONTEND_BEST_PRACTICES.md), and the applicable domain document before modifying this repository.

Mandatory summary:

- Use the shared Axios client and keep API, hooks, components, pages, and types separated.
- Choose one owner for each state value: local React, Redux, or TanStack Query.
- Use explicit input DTOs and output DTOs for all API calls and operations.
- ALWAYS create dedicated files for `types` and `constants`, ALWAYS use domain enums for finite sets (no magic strings), and ALWAYS create dedicated `utils` files for pure logic.
- Use strict TypeScript and NEVER use `any` under any circumstances.
- Reuse Material UI, shared components, guards, query-key patterns, and error utilities.
- Cover mobile, accessibility, role/club permissions, privacy, tests, and docs.
- After every change, before committing/pushing, run locally: `npm run test:unit`, `npm run type-check`, `npm run lint`, and `npx prettier --check "src/**/*.{ts,tsx,js,jsx,css,json}" "e2e/**/*.{ts,tsx,js}" "scripts/**/*.{js,mjs}"` — the same checks as the GitHub Actions workflows, so the push does not break CI. The repo is fully Prettier-formatted, so the full check must report zero files; format changed files before pushing and do not mass-reformat unrelated files. E2E is not required locally by default. See `AGENTS.md`.
- Run every test, type-check, lint, build or Playwright command limited in CPU and RAM (`nice -n 19 systemd-run --user --scope -p MemoryMax=3G -p CPUQuota=200%`, `--workers=1`/`--maxWorkers=1`, `NODE_OPTIONS=--max-old-space-size=2048`); unlimited runs freeze the machine. See `AGENTS.md`.

If this summary and the detailed guide differ, the detailed guide controls.
