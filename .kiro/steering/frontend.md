---
inclusion: fileMatch
fileMatchPattern: ["frontend/src/**/*.ts", "frontend/src/**/*.tsx"]
---

# Frontend conventions

- Use the design tokens in `tailwind.config.ts` (five colours, 8 px spacing scale). Do not add raw hex colours to components.
- Every form control needs a visible label. Status messages that appear without a focus change use a live region.
- Interactive targets are at least 44 px. Focus styles must stay visible.
- Global state lives in Zustand stores in `src/stores/`. Keep server data in `src/services/api.ts` and its typed functions.
- Tests: Vitest for units (axe checks on main screens), Playwright for end-to-end flows. Use `@/` imports.
- Do not store secrets in the browser. Auth tokens are the only credentials the app keeps, and they stay in session storage or the chosen persistent store.
- Run `npm run typecheck`, `npm run lint`, and `npx vitest --run` before finishing a change.
