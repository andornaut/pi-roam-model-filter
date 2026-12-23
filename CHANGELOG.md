# Changelog

## [Unreleased]

- Replace the core registry and hook with a public `ModelPicker` component replacement, so the plugin runs on stock Pi Roam `1.11.0` without a core fork.
- Limit filtering to ModelPicker choices; Change model… and `@` mentions remain unfiltered.
- Use public npm `1.11.0` dependencies and add reactive picker, live-preference and current-selection tests.
- Match the sibling README structure, sanitize examples and keep Developing sections to commands and essentials.
- Simplify provider-scope lookaheads without changing their exact matching behavior.
- Sort ModelPicker providers case-insensitively by display name with provider-id tie-breaking, preserving catalog model order within each provider.

## [0.1.0]

- Add conservative latest-family filtering for Pi Roam's model selection lists, including base-integer ids such as `claude-opus-5` within a clear multi-part version family.
- Add a personal filter list with a latest on/off switch, live regex exclusions and regex allowlists.
- Scope latest, exclusion, allowlist and recent entries to optional provider account/type regexes.
- Add best-effort released/updated calendar-month filters, with explicit date parsing and device-local definition-change history. Unknown dates stay visible.
- Add a form for adding, enabling, removing, saving and cancelling entries, with blank, invalid and duplicate validation.
- Preserve the current choice, distinct variants, ambiguous ids, unique llama.cpp models and the full agent-facing catalog.
- Include pure policy/history tests and page-level registry and form tests.
- Document the model-choice core prerequisite and add canonical Make and container checks.
