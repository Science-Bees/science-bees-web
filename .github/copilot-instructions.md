# Science Bees web contribution rules

The shared governance source is in `../docs/governance/*.tex` from this
repository (the workspace-root `docs/governance/` directory). Keep all role
mandates and these rules aligned with the charters:

- Company commission is constrained to 5%–30%, with changes scheduled only
  after a 30-day notice; show the active rate separately from any scheduled
  rate.
- The internal staff pool is 45% of company commission revenue and must not be
  presented as 45% of student billing.
- Apply POPIA safeguards: direct-marketing consent is optional, explicit, and
  unchecked by default under Section 69; tutor welfare pulse and confidential
  notes must not be exposed outside the Supa Director and Head of Social &
  Welfare roles under Section 26.

Whenever entities, endpoints, pricing or commission rules, or portal workflows
are added or changed, automatically update the relevant LaTeX charters in
`../docs/governance/*.tex` and the shared `../docs/API_CONTRACTS.md`,
`../docs/DATABASE_SCHEMA.md`, and `../docs/ARCHITECTURE.md` in the same change.
Keep `../docs/governance/README.md` mappings current when portal views or
controllers change. Frontend-only checks are not access controls.

## Frontend architecture: Feature-Sliced Design

The web app uses `src/app`, `src/pages`, `src/widgets`, `src/features`,
`src/entities`, and `src/shared`, exposed with the `@app`, `@pages`,
`@widgets`, `@features`, `@entities`, and `@shared` aliases. Import across
slices through each slice's `index.js` public API; keep implementation files
private to their slice.

Dependencies flow only downward: `app` → `pages` → `widgets` → `features` →
`entities` → `shared`. Lower layers must not import higher layers, and feature
slices must not import one another. Put shared domain behavior in `entities`
or cross-domain utilities in `shared`. ESLint enforces these boundaries.

Portal branch ownership after this migration:

- `portal/student`: public pages and student enrollment features.
- `portal/tutor`: tutor pages, onboarding, and tutor operations.
- `portal/director`: team portal shell, catalog, finance, Meet pool, and
  governance features.

Changes shared by multiple portals belong in `entities` or `shared`; preserve
the route and authorization behavior when changing a portal slice.
