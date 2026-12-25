# Gemini Project Instructions — Clubinho NIB Frontend

Before making changes, read and follow:

1. [`AGENTS.md`](AGENTS.md)
2. [`docs/CLUBINHO_FRONTEND_BEST_PRACTICES.md`](docs/CLUBINHO_FRONTEND_BEST_PRACTICES.md)
3. The applicable domain document under `docs/`

Use the existing React/Vite/MUI architecture, shared Axios client, deliberate Redux/TanStack Query ownership, mandatory input and output DTOs for all API operations, mandatory dedicated files for `types` and `constants`, mandatory domain enums for finite sets (no magic strings), mandatory dedicated `utils` files for pure logic, strict typed contracts with NEVER any `any` under any circumstances, responsive accessible UI, API-enforced permission assumptions, and tests for every behavior change. Preserve privacy and unrelated local changes. After every change, before committing/pushing, run locally `npm run test:unit`, `npm run type-check`, `npm run lint`, and `npx prettier --check "src/**/*.{ts,tsx,js,jsx,css,json}" "e2e/**/*.{ts,tsx,js}" "scripts/**/*.{js,mjs}"` — the same checks as the GitHub Actions workflows, so the push does not break CI. The repo is fully Prettier-formatted, so the full check must report zero files; format changed files before pushing and do not mass-reformat unrelated files. E2E is not required locally by default. Run every test, type-check, lint, build or Playwright command limited in CPU and RAM (`nice -n 19 systemd-run --user --scope -p MemoryMax=3G -p CPUQuota=200%`, one worker, `NODE_OPTIONS=--max-old-space-size=2048`); see `AGENTS.md`.
