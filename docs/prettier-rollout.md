# Prettier and ESLint rollout

**Status: configuration candidate.** Formatting, lint fixes, final CI gate and runtime verification are tracked below and will be updated with exact revisions.

## Baseline and compatibility evidence

- Rollout base: `0d11af7cc83f503079fbc7968e5b777c4929df01` (the work-item commit). Application code is unchanged from clean revision `2caf238deea166c6ce30b3c700d03ba4723566f2`.
- Baseline `make check` exited 0 at `2026-12-23T02:08:01.563645181-05:00`. Baseline CI Test `51271806907` and AI attributions `51271807003` passed at `2caf238`.
- Canonical configuration: github-config-drift `870dc08f66dd335fbe716cd03694c207fcdcce33`. Canonical validation is complete; its two indented workflow fragments are intentionally ignored.
- Installation Settings alias pilot: TypeScript 7, plugin check, unit loader and page loader all exited 0 at `2026-12-23T02:05:26.879368286-05:00`.
- Model filter isolated alias pilot at `2caf238`: TypeScript 7, plugin check, unit loader and page loader all exited 0 at `2026-12-23T02:08:36.656181450-05:00`. The scratch used `typescript` aliased to `@typescript/typescript6` and `typescript-7` aliased to `typescript@7.1.1-rc`.

## Compatibility adaptation

ESLint `10.17.0` could not be installed with `eslint-plugin-jsx-a11y@6.10.2`, whose peer range ends at ESLint 9. This rollout uses `@eslint/js` and `eslint` `^9.39.5`, the latest ESLint 9 release, rather than forcing an unsupported peer. npm also reports that ESLint 9 is no longer supported upstream; that remains an evidence gap against the canonical ESLint 10 configuration.

## Rule coverage

`docs/biome-rule-inventory.md` lists all 218 enabled Biome rules and their dispositions. Coverage is category-level, not a claim of one-to-one equivalence. Accessibility rules map to `eslint-plugin-jsx-a11y`; correctness and complexity rules map to TypeScript/ESLint where equivalents exist; style-only rules are deliberately dropped in favor of Prettier. Rules without an equivalent are deliberately dropped and recorded as such.

## Commit and verification plan

1. **Config:** canonical shared rules, local React config, TypeScript aliases, package scripts and hook configuration; Biome remains temporarily as `check:biome` fallback.
2. **Formatter:** Prettier only; review the formatting-only diff and prove idempotence.
3. **Lint fixes:** ESLint autofixes and narrow non-behavioral manual fixes; prove import-order and accessibility gates in scratch copies.
4. **CI gate:** remove Biome, add Prettier to container checks, update documentation, push and require green CI, then run `check-drift.py` last.
5. **Runtime:** apply the final revision and verify the plugin is loaded, the source is ready and the shared Settings form still works. No settings migration or history rewrite is in scope.

Seeded format, import-order, hook-dependency and accessibility failure proofs, exact revisions and any remaining evidence gaps will be recorded here before the item closes.
