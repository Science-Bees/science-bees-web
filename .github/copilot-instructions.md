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
