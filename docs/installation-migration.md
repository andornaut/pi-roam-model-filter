# Installation-wide filter migration plan

**Status: shipped on 2026-12-23 in `646f30214a6a9c2322a8315ce1c5b6bb400fabf9`.** The procedures below are retained for future approved migrations and rollbacks. Runtime migration, installation, restart and rollout each require separate explicit approval.

## Recent models removal — ck-0003

- Andornaut explicitly approved removing the entire Recent models feature on 2026-12-23. The active entry was removed through the public Settings form before the new schema was applied; Latest, both Only entries and the Exclusion entry were verified unchanged after reload.
- The pre-removal Settings export is `/home/andornaut/.local/state/pi/pis/default/model-filter-backups/pre-recent-removal-20261223T124336Z.json`, SHA-256 `80eb1123213b63d515793293d515b4f29a06159964985c58b055553f2c87777b`. It was validated against the pre-removal schema.
- The separate history backup is `/home/andornaut/.local/state/pi/pis/default/model-filter-backups/pre-recent-removal-20261223T124336Z-history.json`, SHA-256 `097b4b41611f3236b1dce30fbecc18d8f4a6bd1bb0a30e194e5fec595b10330c`. The live local history cache was preserved untouched and is no longer read by the plugin.
- The running pre-removal revision was `e954179b458da04c8c2ea1c4a1f686f711a304b0`. Active schemas and `readFiltersExport` intentionally reject the removed `recent` kind. Restoring a pre-removal export requires that plugin revision as well as the export; do not weaken the active schema to accept it.
- Schema version 2 is required because version 1 stored fingerprints cannot change in place. Version 1 declarations remain only for contract evolution, older-holder mappings and migration tests. `migrateFilterSettings` purely removes Recent entries, preserves supported entries and falls back safely on malformed data; reads do not rewrite old rows.
- No full data-directory backup was made. After version 2 activates, old code refuses the newer store, so a full rollback also requires a pre-migration data-directory copy. The Settings and history exports above are preserved, but they are not a substitute for that copy.

## Rollout record

- Andornaut explicitly approved shipping with “Ship it. Don't wait for approval” on 2026-12-23.
- Before installation, the live form's four enabled rules were exported as `pre-install-20261223T062323Z.json`, outside the repository. `readFiltersExport` validated the file and confirmed that it exactly matched `SEED_FILTERS`, so no overwrite was needed. The backup file's SHA-256 is `b81d6387ff9eec8f72de9d4f5535b82f6c41266afaed9c30a4107fd2b9e9bc88`. Validation was performed in the model-filter session. Pi Workspace subsequently reported that it could not locate the backup or checksum, so independent reverification remains unavailable; the preserved-file claim must not be treated as independently reverified.
- The reviewed candidate was merged as `646f30214a6a9c2322a8315ce1c5b6bb400fabf9`; dependencies were installed and the supervised Pi service restarted. The plugin reports `loaded` and its source reports `ready`.
- Pi Roam Installation Settings observed automatic creation of one `andornaut.model-filter.settings` thing at `2026-12-23T06:21:26.269Z`. Its exact seed is `SEED_FILTERS` in `contract.ts`, also mirrored in `README.md`; the canonical `exportFilters(SEED_FILTERS)` SHA-256 is `666b2c9dd4690c088eb75e1f89a88a2d8731ffdde3dde3af8081d652db07abd0`.
- Public thing discovery found exactly one shared Model filters thing. The central Installation Settings form matched the pre-install export field-for-field, and ModelPicker showed the approved families while preserving Mistral 5 Flash as the current choice.
- Legacy preference rows were not written or deleted. The pre-install export remains preserved outside the repository. The code merge is `646f30214a6a9c2322a8315ce1c5b6bb400fabf9`, and the final installed rollout-record revision is `b178f99e0323a2cc7a1b5e54a53dfc362725c060`; the personal-filter rollback designation remains `b34e7a675a535b52ab32189b1d19737b10b10d20`.

## Storage and invariants

- The active list is one thing of kind `andornaut.model-filter.settings`, named **Model filters**, at `PI_WORKSPACE`. Code discovers it with `useThings(..., { kind: ModelFiltersKind, from: "here" })`; no runtime thing id is hardcoded.
- Zero or multiple matching things are an error. The picker fails open with the full catalog rather than choosing a list arbitrarily.
- The legacy preference remains `andornaut.model-filter.filters`, now version 2 with a pure version 1 migration. Its declaration remains registered so an approved migration can read it through public `MyPreferences` APIs. The active picker and form never read or write it, and no candidate code deletes its rows. The active kind contract and thing value are also version 2; version 1 declarations are retained only for evolution and migration tests.
- The first shared thing is seeded from `SEED_FILTERS`, which exactly mirrors **Example: our current configuration** in `README.md`. The legacy default remains unchanged.
- Shared writes replace the complete `FilterSettings` value atomically through the public `configure` method. Personal rows are inactive history, not a fallback that can silently diverge from the shared list.

## Export format

`@andornaut/pi-roam-model-filter/migration` exposes pure `exportFilters` and `readFiltersExport` helpers. The format is:

```json
{
  "version": 1,
  "value": {
    "filters": []
  }
}
```

`value` is the complete `FilterSettings` object. The helpers perform no I/O and do not read or mutate storage. `readFiltersExport` refuses malformed JSON, unsupported versions and schema-invalid lists before an approved migration uses the value.

## Export procedure — requires approval

1. On the current personal-filter version, sign in as Andornaut and record the installed commit.
2. In a reviewed, one-off migration view, read the legacy value with public `usePreference(ModelFilters)`. Call `exportFilters(value)` and save the resulting text as a local, timestamped JSON file. The candidate deliberately does not register this view; adding it belongs to the separately approved migration.
3. Do not call the preference setter. Verify that `readFiltersExport(exportText)` returns the same value, and record a checksum of the export file.
4. Keep the export until the shared installation has been verified and a rollback window has closed.

The required read is only:

```ts
const [value] = usePreference(ModelFilters);
const exportText = exportFilters(value);
```

## Seed procedure — requires approval

1. Compare the exported `value` with `SEED_FILTERS`. If they are identical, the kind's declared seed is sufficient and no overwrite is needed.
2. In the approved maintenance window, install/apply the candidate. Its server facet creates the Pi-root Settings thing with `SEED_FILTERS`; its web facet discovers that thing by kind.
3. If the export differs, show both lists in the reviewed migration view and obtain explicit confirmation before overwriting. Through the public shared hold, call `held.can.edit.configure(exportedValue, ctx)`. This replaces the whole shared list atomically. Never write the legacy preference as part of seeding.
4. Verify that the shared Settings form and ModelPicker match the approved export, that exactly one shared thing exists, and that a fresh legacy export is byte-for-byte equivalent in value to the original. Do not delete either store.

If export, validation, singleton discovery or permission verification fails, stop the migration. The picker fails open; do not improvise with direct table reads or deletes.

## Rollback procedure — requires approval

Recorded at this review: the actual installed source was `b34e7a675a535b52ab32189b1d19737b10b10d20`, and that is the exact rollback designation. The later `8ba45deb01e2a8b4d3cec76eb4e2fb8088b7ee9b` changelog/package-metadata commit was not applied to the running plugin. Rollout evidence must reconfirm the installed revision and update this designation if it changed.

1. Before removing the candidate, read the active shared list through its public hold and save `exportFilters({ filters: held.data.filters })` as a separate rollback export. Validate it with `readFiltersExport`.
2. Reinstall the recorded personal-filter release, `b34e7a675a535b52ab32189b1d19737b10b10d20`, through the normal plugin installation process. Do not substitute a different commit without recording the actual installed source and exact rollback designation in the rollout evidence. After a schema-version activation, also restore a pre-migration data-directory copy: old code refuses the newer store, and a filter export alone does not roll back that store.
3. Do **not** delete the shared thing, its value or any legacy preference rows. The previous version ignores the shared thing and reads the preserved personal preference, restoring the pre-candidate behavior. Deletion requires a separate explicit approval.
4. Verify that the legacy value still matches the original export and that ModelPicker again follows it. Keep the shared rollback export for a later approved seed; if shared edits must be restored, repeat the approved seed procedure with that file.
