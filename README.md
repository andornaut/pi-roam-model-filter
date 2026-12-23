# Model filter

[![Test](https://github.com/andornaut/pi-roam-model-filter/actions/workflows/test.yml/badge.svg?branch=main&event=push)](https://github.com/andornaut/pi-roam-model-filter/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/license/MIT)

Filter Pi Roam's ModelPicker lists with provider-scoped latest-version rules, regex exclusions, regex allowlists and best-effort recent-date rules, while keeping the full catalog available to existing sessions and agents.

## Features

- A public `ModelPicker` component replacement for stock Pi Roam `1.11.0`; no core fork or private API
- Latest-alias and clear version-family filtering, including base-integer ids within a multi-part family
- Provider-scoped latest, exclusion, allowlist and recent-date rules
- Case-insensitive alphabetical provider groups with provider-id tie-breaking; catalog model order is preserved within each provider
- One live installation-wide Settings list, discovered by kind with no hardcoded runtime thing id
- A registered Settings form reusable through public `ThingPart`, plus current-choice preservation
- Fail-open behavior with the full catalog when shared Settings are missing, ambiguous or unavailable
- Best-effort released dates and device-local definition-change history for updated dates
- No changes to the full catalog, read-only counts, name lookups or agent-facing model availability

## Requirements

- Pi Roam `^1.11.0` from the public package
- Node.js `26.15.1` or later for development

## Installation

The installation-wide storage change and future migrations require separate explicit approval. See the [export, seed and rollback runbook](./docs/installation-migration.md) for the procedures and the completed rollout record.

From a local checkout, with Pi Roam running:

```bash
npm install --ignore-scripts
pi-roam plugin install .
```

Once published, install from the repository instead:

```bash
pi-roam plugin install git:github.com/andornaut/pi-roam-model-filter
```

Installation asks for confirmation; noninteractive use requires `--yes`. Apply edits with **Plugins → Apply** or `pi-roam apply`. After changing `package.json` or its lockfile, run `npm install --ignore-scripts` and restart Pi Roam. A foreground server started with `pi-roam server` must be restarted by its operator.

## Configuration

Open **Pi → Settings → Model filters**. The central **Installation Settings** app can reuse the same registered form through public `ThingPart`. Every surface edits the same installation-wide list:

- **Latest versions only** turns latest-family filtering on or off. Its optional **provider regex** limits where it applies.
- **Add filter** chooses **Exclusion filter**, **Only filter** or **Recent models**. The selected type reveals its fields, including an optional **provider regex**. Submitting appends to the configured list above and resets the add form.
- Every entry has an enable switch and an optional, separately labeled **provider regex**. Exclusion and allowlist entries also have a separately labeled **model regex**. **Save filters** writes the whole list atomically; **Cancel** discards the draft.

Each configured filter has a header naming its type. Horizontal rules appear only between complete filters, never between a filter's fields. Major sections have generous spacing, and the add form shows only the selected type's fields.

Model patterns are case-insensitive JavaScript regexes tested against both the model id and display name. Blank, invalid and duplicate patterns are rejected in the form. An invalid pattern already in stored data is skipped without breaking other filters or hiding every model.

Provider regexes are also case-insensitive and are tested against both the provider account name and provider type name. Blank means every provider. A nonmatching provider bypasses that entry, so negative scopes such as `^(?!llama\.cpp$)` and `^(?!(?:mistral|llama\.cpp)$)` can exempt one or more exact provider names. A trailing `.*` is unnecessary for boolean matching. Prefixes such as `^mistral` work as ordinary regexes. Invalid stored provider patterns skip only their entry.

### Latest-family rules

- An explicit `latest` alias (`-latest`, `_latest`, `.latest`, `:latest` or `/latest`) supersedes wholly numeric snapshots below the same base id.
- Without a latest alias, versions are compared only within the same provider, family and variant. A clear multi-part version establishes the family; a base single-integer id in that family also compares, with missing components read as zero. Lower versions are hidden; equal newest versions all stay.
- Non-numeric variants such as `codex` and `flash` are separate families and compare only within the same variant. Unknown ids, single-integer-only families and ambiguous dates stay visible rather than risking a distinct model being hidden.

For example, `acme-model-latest` supersedes `acme-model-2508`, `acme-model-5-4` supersedes `acme-model-5-3`, and `acme-model-5-6` supersedes both `acme-model-5-5` and the base `acme-model-5`. A distinct variant remains when no newer version exists in that variant.

### Best-effort recent-date rules

Recent filters accept a whole-number window from 1 to 120 calendar months. They are deliberately conservative:

- **Released** recognizes explicit `YYYY-MM-DD`, `YYYYMMDD`, `YYYY.MM.DD` and `YYYY_MM_DD` dates in model ids or display names. A short `YYMM` suffix is recognized only in the model id. Full dates take precedence over short suffixes.
- **Updated** uses device-local definition history. First sight records history but is **not** an update. A `lastChangedAt` date is recorded only when a previously seen model definition's hash changes. Until then, the filter falls back to the released date.
- Invalid, ambiguous or unknown dates stay visible. An invalid clock also fails open. The cutoff calendar month itself is included.

This is not authoritative upstream release or deprecation metadata. Pi Roam's current model catalog does not expose per-model release/update timestamps, and local update history starts only when a recent filter observes the model. Definition hashing covers the model data visible to selection lists.

### Example: our current configuration

This is our current rule order as a complete, copy-paste example and the candidate's `SEED_FILTERS` value. It keeps the Mistral 5 family and all llama.cpp models, applies latest-version filtering elsewhere, allows only the named families, excludes OpenAI Healthcare, and applies a six-month Updated recency window to every provider except llama.cpp.

```json
{
  "filters": [
    {
      "kind": "latest",
      "enabled": true,
      "provider": "^(?!llama\\.cpp$)"
    },
    {
      "kind": "only",
      "enabled": true,
      "provider": "^(?!(?:mistral|llama\\.cpp)$)",
      "pattern": "(?:^|[^a-z])(?:fable|opus|sonnet|haiku|astra|sol|terra|luna)(?:$|[^a-z])"
    },
    {
      "kind": "only",
      "enabled": true,
      "provider": "^mistral$",
      "pattern": "^mistral[- ]5\\b"
    },
    {
      "kind": "exclude",
      "enabled": true,
      "provider": "^openai$",
      "pattern": "healthcare"
    },
    {
      "kind": "recent",
      "enabled": true,
      "provider": "^(?!llama\\.cpp$)",
      "months": 6,
      "basis": "updated"
    }
  ]
}
```

The provider lookaheads omit a trailing `.*` because only a boolean match is needed; the family scope also shares one end anchor across its alternatives. The family allowlist uses letter boundaries so `sol` does not match `console`. Mistral uses a positive only rule instead of a negative-lookahead rejection. The OpenAI and Anthropic allowlists are default-deny, so new families require explicit approval; targeted exclusions such as Healthcare are layered on top.

With these rules:

- **ModelPicker:** only the approved latest families remain, Mistral is limited to its 5 family, llama.cpp bypasses latest and recent filtering, Healthcare variants are excluded, and other providers use the six-month Updated window.
- **Current choice:** remains visible even if it later stops matching the rules.
- **Other surfaces:** Change model… and `@` mentions show their original, unfiltered catalogs.

## Usage

1. Open the installation-wide **Model filters** Settings form, adjust the rules and choose **Save filters**.
2. Open ModelPicker in a composer, start/project form or session defaults and choose one of the filtered models.
3. Use **Change model…** or `@` mentions when you need the original, unfiltered catalog.

## Privacy and safety

The plugin reads model ids, display names and definitions from provider rows, plus the installation-wide Model filters Settings thing. It reads no credentials or message content and makes no network requests. Active storage is provided by the public things layer. The legacy `pi.preferences` declaration remains only so a separately approved migration can export the signed-in person's old value; active filtering neither reads nor writes that personal value, and no candidate code deletes it.

When an enabled recent filter applies to a provider, the plugin keeps a capped (5,000-entry), device-local `localStorage` history cache containing provider/model ids, definition hashes and first-seen, last-seen and actual last-changed timestamps. First sight has no last-changed timestamp. Storage is best effort: malformed, unavailable or full storage never breaks selection. Clearing this site's local storage resets the history. A `WeakMap` separately caches each raw catalog array's latest-family hidden ids until that array changes.

## Limitations

- Only ModelPicker is filtered. **Change model… and `@` model mentions are not filtered.**
- Missing or multiple shared Settings things fail open with the full catalog rather than selecting an arbitrary list.
- Providers are sorted case-insensitively by display name, then provider id. Models keep catalog order within each provider; current/recent-provider reordering is not used.
- The replacement uses popovers at every width rather than the built-in mobile sheet.
- Public picker props expose the current choice but not workspace or agent context; the bundled rules use only model and provider data.
- Recent dates are best effort. Unknown dates remain visible, and local update history begins only when a recent filter observes a model.
- Allowlists require explicit approval for each new model family.

## Developing

Requires Node.js `26.15.1`, Make and Docker.

```bash
make check  # Full validation
make lint   # Static checks and documentation
make test   # Unit and browser tests
make build  # Package dry run
```

For host-side checks:

```bash
npm install --ignore-scripts
npx husky
npm run format
npm run check
npm test
npm run test:page
```

## License

[MIT](./LICENSE)
