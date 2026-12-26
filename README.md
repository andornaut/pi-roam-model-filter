# Model filter

[![Test](https://github.com/andornaut/pi-roam-model-filter/actions/workflows/test.yml/badge.svg?branch=main&event=push)](https://github.com/andornaut/pi-roam-model-filter/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/license/MIT)

Pi Roam plugin that shortens the model picker with latest-version, exclusion and allowlist rules for each provider. The full catalog stays available to existing sessions and agents.

## Features

- A public `ModelPicker` component replacement
- Latest-alias and clear version-family filtering, including base-integer ids within a multi-part family
- Provider-scoped latest, exclusion and only rules
- Live read-only match counts and native-details previews for saved exclusion and only entries, using current draft regexes and the raw new-session catalog, grouped by provider and Applied or Not applied state
- Case-insensitive alphabetical provider groups with provider-id tie-breaking; catalog model order is preserved within each provider
- One live installation-wide Settings list, discovered by kind with no hardcoded runtime thing id
- A registered Settings form reusable through public `ThingPart`, plus current-choice preservation
- Fail-open behavior with the full catalog when shared Settings are missing, ambiguous or unavailable
- No changes to the full catalog, read-only counts, name lookups or agent-facing model availability

## Requirements

- Pi Roam `^1.11.0`
- Node.js `26.15.1` or later for development

## Installation

With Pi Roam running, install the plugin. The command asks for confirmation; noninteractive use requires `--yes`:

```bash
pi-roam plugin install npm:@andornaut/pi-roam-model-filter
```

Restart Pi Roam if the Plugins page requests it. A foreground server started with `pi-roam server` must be restarted by its operator.

This is a Pi Roam plugin. `pi install` does not load it into the `pi` CLI.

## Configuration

Open **Pi → Settings → Model filters**. The [Plugin settings](https://github.com/andornaut/pi-roam-plugin-settings) app can reuse the same registered form through public `ThingPart`. Every surface edits the same installation-wide list:

- **Latest versions only** turns latest-family filtering on or off and commits its switch on change. Its optional **provider regex** limits where it applies and commits on blur.
- **Add filters** chooses **Exclusion filter** or **Only filter**. The selected type reveals its fields, including an optional **provider regex**. Type selection and text blur flush the current saved-filter draft without appending. **Add filter** validates and appends immediately, then resets the add form only after a successful write.
- Every entry has an optional, separately labeled **provider regex** and, for exclusion and only entries, a separately labeled **model regex**. Text fields commit on blur. The enable field places its switch beside the **Enabled** label, with help below stating that disabled entries stay in the list but are not applied, and commits on change. **Remove filter** appears on the following line and commits immediately as a distinct action.
- Saved exclusion and only entries have a native **details/summary** match preview between their regex fields and **Enabled**. Match previews use the unfiltered catalog of models offered to new sessions. The form reads that catalog in its workspace and shows live singular or plural counts even while collapsed, including **Disabled, would match N models** for disabled entries. Model and provider regex edits settle after 200 ms, enabled and row-structure changes stay immediate, and blur refreshes immediately. Preview interactions do not commit a dirty draft. Exclusion previews list matching in-scope models that the entry would hide when enabled. Only previews list matching in-scope models that satisfy the entry and explain that, when enabled, nonmatching in-scope models are hidden and other enabled filters still apply. Each preview evaluates only its own entry, not the combined effect of other filters, and never writes Settings. An empty catalog and a pattern with zero matches have distinct messages. Provider groups key by provider id and sort case-insensitively by display name, account name, then provider id. State groups are **Applied** for enabled entries and **Not applied** for disabled entries, with labeled uncapped totals, semantic green or gray text, and emphasis. Models sort case-insensitively by display name then model id, and rows show only those fields. One global list shows ten matches initially after sorting, with **Show all N models** and **Show fewer**. Latest entries and Add drafts have no preview.
- Every commit trims and validates the complete candidate, including other clean local edits, and atomically replaces the complete list. Any invalid part blocks the write and leaves the draft available for retry. The list is limited to 100 entries in both logic and the Add button state.

While a write is pending, text inputs are read-only and switches, the type selector, Add and Remove are disabled, and preview controls are inert. Success clears only the unchanged sent draft. Failure keeps a retryable draft, and neither Add nor Remove is applied optimistically. There are no **Save** or **Cancel** buttons.

The **Filters** section groups the existing filters, whose smaller headers sit one heading level below it. **Add filters** is a sibling section with its own description and a horizontal rule before it. The section headers use list and add icons respectively. Horizontal rules also appear between complete filters, never between a filter's fields. Major sections have generous spacing, and the add form shows only the selected type's fields.

Model patterns are case-insensitive JavaScript regexes tested against both the model id and display name. Blank, invalid and duplicate patterns are rejected in the form. An invalid pattern already in stored data is skipped without breaking other filters or hiding every model.

Provider regexes are also case-insensitive and are tested against both the provider account name and provider type name. Blank means every provider. A nonmatching provider bypasses that entry, so negative scopes such as `^(?!llama\.cpp$)` and `^(?!(?:mistral|llama\.cpp)$)` can exempt one or more exact provider names. A trailing `.*` is unnecessary for boolean matching. Prefixes such as `^mistral` work as ordinary regexes. Invalid stored provider patterns skip only their entry.

### Latest-family rules

- An explicit `latest` alias (`-latest`, `_latest`, `.latest`, `:latest` or `/latest`) supersedes wholly numeric snapshots below the same base id.
- Without a latest alias, versions are compared only within the same provider, family and variant. A clear multi-part version establishes the family; a base single-integer id in that family also compares, with missing components read as zero. Lower versions are hidden; equal newest versions all stay.
- Non-numeric variants such as `codex` and `flash` are separate families and compare only within the same variant. Unknown ids, single-integer-only families and ambiguous versions stay visible rather than risking a distinct model being hidden.

For example, `acme-model-latest` supersedes `acme-model-2508`, `acme-model-5-4` supersedes `acme-model-5-3`, and `acme-model-5-6` supersedes both `acme-model-5-5` and the base `acme-model-5`. A distinct variant remains when no newer version exists in that variant.

### Example configuration

These are the default rules (`SEED_FILTERS`) a first install gets. They keep the Mistral 5 family, the DeepSeek and GLM models of Mistral Vibe and all llama.cpp models, apply latest-version filtering elsewhere, allow only the named families and exclude OpenAI Healthcare.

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
      "provider": "^(?!(?:mistral|mistral vibe|llama\\.cpp)$)",
      "pattern": "(?:^|[^a-z])(?:fable|opus|sonnet|haiku|astra|sol|terra|luna)(?:$|[^a-z])"
    },
    {
      "kind": "only",
      "enabled": true,
      "provider": "^mistral$",
      "pattern": "^mistral[- ]5\\b"
    },
    {
      "kind": "only",
      "enabled": true,
      "provider": "^mistral vibe$",
      "pattern": "^(?:mistral[- ]5\\b|deepseek|zai-glm)"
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

The provider lookaheads omit a trailing `.*` because only a boolean match is needed; the family scope also shares one end anchor across its alternatives. The family only filter uses letter boundaries so `sol` does not match `console`. Mistral uses a positive only rule instead of a negative-lookahead rejection. The general only filter is default-deny for OpenAI and Anthropic, so new families require explicit approval; the targeted OpenAI Healthcare exclusion is layered on top.

With these rules:

- **ModelPicker:** only the approved latest families remain, Mistral is limited to its 5 family, Mistral Vibe to the Mistral 5, DeepSeek and GLM families, llama.cpp bypasses latest filtering, and OpenAI Healthcare variants are excluded.
- **Current choice:** remains visible when catalogued even if it later stops matching the rules.
- **Other surfaces:** Change model… and `@` mentions show their original, unfiltered catalogs.

## Usage

1. Open the installation-wide **Model filters** Settings form. Move focus away from edited text to commit on blur, use switches and discrete controls to commit on change, and choose **Add filter** or **Remove filter** for an immediate atomic whole-list write. Invalid drafts are not written, and no separate confirmation step exists.
2. Open ModelPicker in a composer, start/project form or session defaults and choose one of the filtered models.
3. Use **Change model…** or `@` mentions when you need the original, unfiltered catalog.

## Privacy and safety

The plugin reads model ids, display names and definitions from provider rows, plus the installation-wide Model filters Settings thing. The preview reads the same raw new-session catalog in the form's workspace and never writes filter Settings. The plugin reads no credentials or message content and makes no network requests. Active storage is one installation-wide Settings thing at Pi root, replaced atomically through the public things layer.

A `WeakMap` caches each raw catalog array's latest-family hidden ids until that array changes.

## Limitations

- Only ModelPicker is filtered. **Change model… and `@` model mentions are not filtered.**
- Missing or multiple shared Settings things fail open with the full catalog rather than selecting an arbitrary list.
- Providers are sorted case-insensitively by display name, then provider id. Models keep catalog order within each provider; current-provider reordering is not used.
- The replacement uses popovers at every width rather than the built-in mobile sheet.
- Public picker props expose the current choice and an optional workspace id for adding providers, but no agent context; the bundled rules use only model and provider data.
- The default only filters require explicit approval for each new model family.

## Developing

Requires Node.js `26.15.1` or later, GNU Make, Bash, Git, GNU coreutils/findutils, POSIX awk and Docker. CI uses Docker `29.10.2`. Container checks follow the [container check contract](./docs/container-checks.md).

```bash
make check  # Static checks, all tests, markdownlint, ShellCheck and package dry run
make lint   # Static checks, markdownlint and ShellCheck
make test   # Unit and browser tests
make build  # Package dry run
```

To install from a local checkout:

```bash
npm install --ignore-scripts
pi-roam plugin install .
```

### Releasing

Set the new version in `package.json`, `package-lock.json` and `plugin.json`, commit it to `main` and wait for its checks. Then push a tag named after the version, which publishes to npm through [trusted publishing](https://docs.npmjs.com/trusted-publishers):

```bash
git tag -a v1.2.3 -m v1.2.3
git push origin v1.2.3
```

## License

[MIT](./LICENSE)
