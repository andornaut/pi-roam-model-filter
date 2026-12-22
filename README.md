# Model filter for Pi Roam

[![Test](https://github.com/andornaut/pi-roam-model-filter/actions/workflows/test.yml/badge.svg?branch=main&event=push)](https://github.com/andornaut/pi-roam-model-filter/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/license/MIT)

Filter Pi Roam's ModelPicker lists with provider-scoped latest-version rules, regex exclusions, regex allowlists and best-effort recent-date rules, while keeping the full catalog available to existing sessions and agents.

## Features

- A public `ModelPicker` component replacement for stock Pi Roam `1.11.0`; no core fork or private API
- Latest-alias and clear version-family filtering, including base-integer ids within a multi-part family
- Provider-scoped latest, exclusion, allowlist and recent-date rules
- Live personal preferences, with the current choice and provider/model ordering preserved
- Best-effort released dates and device-local definition-change history for updated dates
- No changes to the full catalog, read-only counts, name lookups or agent-facing model availability

## Requirements

- Pi Roam `^1.11.0` from the public package
- Node.js `26.15.1` or later for development

## Installation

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

Open **Preferences → Models → Model filters**:

- **Latest versions only** turns latest-family filtering on or off. Its optional provider regex limits where it applies.
- **Exclusion regex** adds a rule that hides matching models. Choose **Add exclusion** to add it.
- **Only regex** adds an allowlist rule that keeps only matching models where the rule applies. Choose **Add only filter** to add it.
- **Recent models** adds a calendar-month window with a **released** or **updated** date basis. Choose **Add recent filter** to add it.
- Every entry has an enable switch, an optional provider regex and a remove button. **Save filters** writes the whole list atomically; **Cancel** discards the draft.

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

This is our current rule order as a complete, copy-paste example. It keeps the Mistral 5 family and all llama.cpp models, applies latest-version filtering elsewhere, allows only the named families, and excludes OpenAI Healthcare. **No recent-date rule is enabled.**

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
    }
  ]
}
```

The provider lookaheads omit a trailing `.*` because only a boolean match is needed; the family scope also shares one end anchor across its alternatives. The family allowlist uses letter boundaries so `sol` does not match `console`. Mistral uses a positive only rule instead of a negative-lookahead rejection. The OpenAI and Anthropic allowlists are default-deny, so new families require explicit approval; targeted exclusions such as Healthcare are layered on top.

With these rules:

- **ModelPicker:** only the approved latest families remain, Mistral is limited to its 5 family, llama.cpp bypasses latest filtering, and Healthcare variants are excluded.
- **Current choice:** remains visible even if it later stops matching the rules.
- **Other surfaces:** Change model… and `@` mentions show their original, unfiltered catalogs.

## Usage

1. Open **Preferences → Models → Model filters**, adjust the rules and choose **Save filters**.
2. Open ModelPicker in a composer, start/project form or session defaults and choose one of the filtered models.
3. Use **Change model…** or `@` mentions when you need the original, unfiltered catalog.

## Privacy and safety

The plugin reads model ids, display names and definitions from provider rows, plus the signed-in person's filter preference. It reads no credentials or message content and makes no network requests. Preference storage is provided by `pi.preferences`.

When an enabled recent filter applies to a provider, the plugin keeps a capped (5,000-entry), device-local `localStorage` history cache containing provider/model ids, definition hashes and first-seen, last-seen and actual last-changed timestamps. First sight has no last-changed timestamp. Storage is best effort: malformed, unavailable or full storage never breaks selection. Clearing this site's local storage resets the history. A `WeakMap` separately caches each raw catalog array's latest-family hidden ids until that array changes.

## Limitations

- Only ModelPicker is filtered. **Change model… and `@` model mentions are not filtered.**
- The replacement uses popovers at every width rather than the built-in mobile sheet, and does not reproduce the built-in recent-provider reordering.
- Public picker props expose the current choice but not workspace or agent context; the bundled rules use only model and provider data.
- Recent dates are best effort. Unknown dates remain visible, and local update history begins only when a recent filter observes a model.
- Allowlists require explicit approval for each new model family.

## Developing

Checks require Make, Bash, Git, GNU coreutils/findutils and Docker. CI uses Docker `29.10.2`. The [container check contract](./docs/container-checks.md) defines command direction, isolation, image choice and ownership.

```bash
make check  # Static checks, all tests, markdownlint, ShellCheck and package dry run
make lint   # Static checks, markdownlint and ShellCheck
make test   # Unit and browser tests
make build  # Package dry run
```

For a quick host-side run:

```bash
npm install --ignore-scripts
npm run format
npm run check
npm test
npm run test:page
```

The full gate runs in isolated containers with a read-only public source view and writable container copy. Artifacts remain in scratch. The tests cover realistic provider id shapes, latest aliases, distinct variants, clear version families, equal-version ties, conservative unknowns, explicit dates, local change history, released/updated fallback, provider scopes, the example configuration, regex matching and validation, preference schema/versioning, live picker updates, and the complete form workflow.

Source | Purpose
--- | ---
`contract.ts` | Typed filter list and personal preference declaration
`policy.ts` | Pure latest-family, explicit-date and optional age-cutoff policy
`history.ts` | Device-local best-effort definition-change history
`filters.ts` | Preference entries to picker predicates and row filtering
`model-picker.tsx` | Public ModelPicker replacement and reactive preference filtering
`form.tsx` | Latest, exclusion, only and recent filter editor
`server.ts` | Preference declaration registration
`web.tsx` | Public component replacement and preference view
`messages.ts` | Form and preference texts
`plugin.ts` | The plugin's name maker
`test/` | Pure policy, history, schema, picker and page-form tests
`tests/container/stock` | Canonical container isolation and cleanup
`tests/container/check-stock` | Make-target entry point
`tests/container/checks` | Project-owned check commands
`tests/container/markdown` | Frozen markdownlint invocation

## License

[MIT](./LICENSE)
