# Model filter

[![Test](https://github.com/andornaut/pi-roam-model-filter/actions/workflows/test.yml/badge.svg?branch=main&event=push)](https://github.com/andornaut/pi-roam-model-filter/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/license/MIT)

Filter Pi Roam's ModelPicker lists with provider-scoped latest-version rules, regex exclusions and regex allowlists, while keeping the full catalog available to existing sessions and agents.

## Features

- A public `ModelPicker` component replacement for stock Pi Roam `1.11.0`; no core fork or private API
- Latest-alias and clear version-family filtering, including base-integer ids within a multi-part family
- Provider-scoped latest, exclusion and allowlist rules
- Case-insensitive alphabetical provider groups with provider-id tie-breaking; catalog model order is preserved within each provider
- One live installation-wide Settings list, discovered by kind with no hardcoded runtime thing id
- A registered Settings form reusable through public `ThingPart`, plus current-choice preservation
- Fail-open behavior with the full catalog when shared Settings are missing, ambiguous or unavailable
- No changes to the full catalog, read-only counts, name lookups or agent-facing model availability

## Requirements

- Pi Roam `^1.11.0`
- Node.js `26.15.1` or later for development

## Installation

With Pi Roam running, install the plugin from this repository. The command asks for confirmation; noninteractive use requires `--yes`:

```bash
pi-roam plugin install git:github.com/andornaut/pi-roam-model-filter
```

Restart Pi Roam if the Plugins page requests it. A foreground server started with `pi-roam server` must be restarted by its operator.

Installation-wide storage changes and future migrations require separate explicit approval. See the [export, seed and rollback procedures](./docs/installation-migration.md).

## Configuration

Open **Pi → Settings → Model filters**. The central **Installation Settings** app can reuse the same registered form through public `ThingPart`. Every surface edits the same installation-wide list:

- **Latest versions only** turns latest-family filtering on or off. Its optional **provider regex** limits where it applies.
- **Add filter** chooses **Exclusion filter** or **Only filter**. The selected type reveals its fields, including an optional **provider regex**. Submitting appends to the configured list above and resets the add form.
- Every entry has an enable switch and an optional, separately labeled **provider regex**. Exclusion and allowlist entries also have a separately labeled **model regex**. **Save filters** writes the whole list atomically; **Cancel** discards the draft.

Each configured filter has a header naming its type. Horizontal rules appear only between complete filters, never between a filter's fields. Major sections have generous spacing, and the add form shows only the selected type's fields.

Model patterns are case-insensitive JavaScript regexes tested against both the model id and display name. Blank, invalid and duplicate patterns are rejected in the form. An invalid pattern already in stored data is skipped without breaking other filters or hiding every model.

Provider regexes are also case-insensitive and are tested against both the provider account name and provider type name. Blank means every provider. A nonmatching provider bypasses that entry, so negative scopes such as `^(?!llama\.cpp$)` and `^(?!(?:mistral|llama\.cpp)$)` can exempt one or more exact provider names. A trailing `.*` is unnecessary for boolean matching. Prefixes such as `^mistral` work as ordinary regexes. Invalid stored provider patterns skip only their entry.

### Latest-family rules

- An explicit `latest` alias (`-latest`, `_latest`, `.latest`, `:latest` or `/latest`) supersedes wholly numeric snapshots below the same base id.
- Without a latest alias, versions are compared only within the same provider, family and variant. A clear multi-part version establishes the family; a base single-integer id in that family also compares, with missing components read as zero. Lower versions are hidden; equal newest versions all stay.
- Non-numeric variants such as `codex` and `flash` are separate families and compare only within the same variant. Unknown ids, single-integer-only families and ambiguous versions stay visible rather than risking a distinct model being hidden.

For example, `acme-model-latest` supersedes `acme-model-2508`, `acme-model-5-4` supersedes `acme-model-5-3`, and `acme-model-5-6` supersedes both `acme-model-5-5` and the base `acme-model-5`. A distinct variant remains when no newer version exists in that variant.

### Example: our current configuration

This is our current rule order as a complete, copy-paste example and the `SEED_FILTERS` value. It keeps the Mistral 5 family and all llama.cpp models, applies latest-version filtering elsewhere, allows only the named families and excludes OpenAI Healthcare.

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

1. Open the installation-wide **Model filters** Settings form, adjust the rules and choose **Save filters**.
2. Open ModelPicker in a composer, start/project form or session defaults and choose one of the filtered models.
3. Use **Change model…** or `@` mentions when you need the original, unfiltered catalog.

## Privacy and safety

The plugin reads model ids, display names and definitions from provider rows, plus the installation-wide Model filters Settings thing. It reads no credentials or message content and makes no network requests. Active storage is provided by the public things layer. The legacy `pi.preferences` declaration remains only so a separately approved migration can export the signed-in person's old value; active filtering neither reads nor writes that personal value, and no candidate code deletes it.

A `WeakMap` caches each raw catalog array's latest-family hidden ids until that array changes. The plugin does not keep model-history storage.

## Limitations

- Only ModelPicker is filtered. **Change model… and `@` model mentions are not filtered.**
- Missing or multiple shared Settings things fail open with the full catalog rather than selecting an arbitrary list.
- Providers are sorted case-insensitively by display name, then provider id. Models keep catalog order within each provider; current-provider reordering is not used.
- The replacement uses popovers at every width rather than the built-in mobile sheet.
- Public picker props expose the current choice but not workspace or agent context; the bundled rules use only model and provider data.
- Allowlists require explicit approval for each new model family.

## Developing

Requires Node.js `26.15.1` or later, Make, Bash, Git, GNU coreutils/findutils and Docker. CI uses Docker `29.10.2`. Container checks follow the [container check contract](./docs/container-checks.md).

```bash
make check  # Static checks, all tests, markdownlint, ShellCheck and package dry run
make lint   # Static checks, markdownlint and ShellCheck
make test   # Unit and browser tests
make build  # Package dry run
```

For host-side checks without containers:

```bash
npm install --ignore-scripts
npx husky
npm run format
npm run check
npm test
npm run test:page
```

To install from a local checkout instead of the repository URL:

```bash
npm install --ignore-scripts
pi-roam plugin install .
```

## License

[MIT](./LICENSE)
