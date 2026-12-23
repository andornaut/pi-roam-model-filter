# Installation-wide filter migration plan

**Status: plan only.** This document is part of the isolated `ck-0001` candidate. No runtime preference has been read, exported, migrated or deleted, and the candidate has not been installed or applied. Runtime migration, installation, restart and rollout each require separate explicit approval.

## Storage and invariants

- The active list is one thing of kind `andornaut.model-filter.settings`, named **Model filters**, at `PI_WORKSPACE`. Code discovers it with `useThings(..., { kind: ModelFiltersKind, from: "here" })`; no runtime thing id is hardcoded.
- Zero or multiple matching things are an error. The picker fails open with the full catalog rather than choosing a list arbitrarily.
- The legacy preference remains `andornaut.model-filter.filters`, version 1. Its declaration remains registered so an approved migration can read it through public `MyPreferences` APIs. The active picker and form never read or write it, and no candidate code deletes its rows.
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
2. Reinstall the recorded personal-filter release, `b34e7a675a535b52ab32189b1d19737b10b10d20`, through the normal plugin installation process. Do not substitute a different commit without recording the actual installed source and exact rollback designation in the rollout evidence.
3. Do **not** delete the shared thing, its value or any legacy preference rows. The previous version ignores the shared thing and reads the preserved personal preference, restoring the pre-candidate behavior. Deletion requires a separate explicit approval.
4. Verify that the legacy value still matches the original export and that ModelPicker again follows it. Keep the shared rollback export for a later approved seed; if shared edits must be restored, repeat the approved seed procedure with that file.
