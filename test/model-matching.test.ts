// Pure single-entry preview matching: validation states, raw catalog order, provider scope and input immutability.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type {
  ModelInfo,
  ProviderId,
  ProviderRows,
} from "@earendil-works/pi-roam/v1/providers";

import {
  groupModelMatches,
  type ModelMatch,
  type ModelMatchResult,
  previewModelMatches,
} from "../model-matching.ts";

function model(id: string, name: string): ModelInfo {
  return {
    model: id as ModelInfo["model"],
    name,
    reasoning: false,
    contextWindow: 1000,
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  };
}

const catalog: readonly ProviderRows[] = [
  {
    provider: "mistral-login" as ProviderId,
    name: "Mistral Personal",
    providerName: "Mistral",
    models: [
      model("mistral-large-2512", "Mistral Large 3"),
      model("mistral-large-latest", "Mistral Large (latest)"),
      model("other-model", "Another Model"),
    ],
  },
  {
    provider: "anthropic-login" as ProviderId,
    name: "Anthropic Personal",
    providerName: "Anthropic",
    models: [
      model("claude-opus-4-5", "Claude Opus 4.5"),
      model("claude-sonnet-4-5", "Claude Sonnet 4.5"),
    ],
  },
];

function matches(result: ModelMatchResult): readonly ModelMatch[] {
  return result.matches;
}

const ids = (rows: readonly ModelMatch[]) => rows.map(({ info }) => info.model);

function providerRow(
  id: string,
  name: string,
  providerName: string,
  models: readonly ModelInfo[],
): ProviderRows {
  return {
    provider: id as ProviderId,
    name,
    providerName,
    models: [...models],
  };
}

function rawMatch(provider: ProviderRows, info: ModelInfo): ModelMatch {
  return {
    key: `${provider.provider}:${info.model}`,
    info,
    provider,
  };
}

function offeredMatch(
  id: string,
  name: string,
  provider = "provider",
  providerName = "Provider",
  accountName = "Account",
): ModelMatch {
  const row = providerRow(provider, accountName, providerName, [
    model(id, name),
  ]);
  return rawMatch(row, row.models[0]!);
}

function matchResult(
  kind: "ready" | "disabled",
  rows: readonly ModelMatch[],
): ModelMatchResult {
  return { kind, matches: rows };
}

describe("model match preview", () => {
  it("distinguishes blank, invalid model and invalid provider regexes", () => {
    assert.deepEqual(
      previewModelMatches(
        { kind: "exclude", enabled: true, pattern: "   " },
        catalog,
      ),
      { kind: "blank", matches: [] },
    );
    assert.deepEqual(
      previewModelMatches(
        { kind: "only", enabled: true, pattern: "[" },
        catalog,
      ),
      { kind: "invalid-model", matches: [] },
    );
    assert.deepEqual(
      previewModelMatches(
        {
          kind: "exclude",
          enabled: true,
          pattern: "mistral",
          provider: "[",
        },
        catalog,
      ),
      { kind: "invalid-provider", matches: [] },
    );
  });

  it("matches ids and display names case-insensitively in raw order without changing the catalog", () => {
    const before = JSON.stringify(catalog);
    const result = previewModelMatches(
      {
        kind: "exclude",
        enabled: false,
        pattern: "  LARGE|another  ",
      },
      catalog,
    );
    assert.equal(result.kind, "disabled");
    assert.deepEqual(ids(matches(result)), [
      "mistral-large-2512",
      "mistral-large-latest",
      "other-model",
    ]);
    assert.equal(JSON.stringify(catalog), before);
  });

  it("uses the same account and type provider scope semantics as filters, with blank applying everywhere", () => {
    const byType = previewModelMatches(
      {
        kind: "exclude",
        enabled: true,
        pattern: ".",
        provider: "^Mistral$",
      },
      catalog,
    );
    assert.deepEqual(ids(matches(byType)), [
      "mistral-large-2512",
      "mistral-large-latest",
      "other-model",
    ]);

    const byAccount = previewModelMatches(
      {
        kind: "only",
        enabled: true,
        pattern: ".",
        provider: "^Anthropic Personal$",
      },
      catalog,
    );
    assert.deepEqual(ids(matches(byAccount)), [
      "claude-opus-4-5",
      "claude-sonnet-4-5",
    ]);

    const everywhere = previewModelMatches(
      {
        kind: "only",
        enabled: true,
        pattern: ".",
        provider: "   ",
      },
      catalog,
    );
    assert.equal(matches(everywhere).length, 5);
  });

  it("returns raw matches for either entry kind and reports zero matches without composing filters", () => {
    const only = previewModelMatches(
      { kind: "only", enabled: true, pattern: "opus" },
      catalog,
    );
    const disabledExclude = previewModelMatches(
      { kind: "exclude", enabled: false, pattern: "opus" },
      catalog,
    );
    assert.equal(only.kind, "ready");
    assert.equal(disabledExclude.kind, "disabled");
    assert.deepEqual(ids(matches(only)), ["claude-opus-4-5"]);
    assert.deepEqual(ids(matches(disabledExclude)), ["claude-opus-4-5"]);

    const empty = previewModelMatches(
      { kind: "only", enabled: true, pattern: "no-match" },
      catalog,
    );
    assert.deepEqual(matches(empty), []);
  });

  it("groups by provider ID and classifies every raw row by entry state", () => {
    const rows = [
      offeredMatch("b", "Beta", "provider-b", "Alpha", "Shared"),
      offeredMatch("a", "Alpha", "provider-a", "Alpha", "Shared"),
    ];
    const ready = groupModelMatches(matchResult("ready", rows));
    assert.equal(ready.total, 2);
    assert.equal(ready.visible, 2);
    assert.deepEqual(
      ready.providers.map(({ provider }) => provider),
      ["provider-a", "provider-b"],
    );
    assert.deepEqual(
      ready.providers.map((provider) =>
        provider.states.map(({ state, total }) => ({ state, total })),
      ),
      [[{ state: "applied", total: 1 }], [{ state: "applied", total: 1 }]],
    );

    const disabled = groupModelMatches(matchResult("disabled", rows));
    assert.deepEqual(
      disabled.providers.map((provider) =>
        provider.states.map(({ state }) => state),
      ),
      [["not-applied"], ["not-applied"]],
    );
  });

  it("sorts providers and models case-insensitively with deterministic exact ties", () => {
    const rows = [
      offeredMatch("z", "Z", "provider-z", "Same", "beta"),
      offeredMatch("b", "B", "provider-b", "Same", "alpha"),
      offeredMatch("c", "C", "provider-c", "Same", "Beta"),
      offeredMatch("a", "A", "provider-a", "same", "Alpha"),
    ];
    const grouped = groupModelMatches(matchResult("ready", rows));
    assert.deepEqual(
      grouped.providers.map(({ provider }) => provider),
      ["provider-a", "provider-b", "provider-c", "provider-z"],
    );

    const modelTies = groupModelMatches(
      matchResult("ready", [
        offeredMatch("A", "same"),
        offeredMatch("a", "Same"),
        offeredMatch("b", "Same"),
      ]),
    );
    assert.deepEqual(
      modelTies.providers[0]?.states[0]?.rows.map(
        ({ match }) => match.info.model,
      ),
      ["a", "A", "b"],
    );

    const providerTies = groupModelMatches(
      matchResult("ready", [
        offeredMatch("one", "One", "provider-a", "same", "account"),
        offeredMatch("two", "Two", "Provider-A", "Same", "Account"),
      ]),
    );
    assert.deepEqual(
      providerTies.providers.map(({ provider }) => provider),
      ["Provider-A", "provider-a"],
    );
  });

  it("sorts all rows before one global cap and retains uncapped state totals", () => {
    const alpha = providerRow(
      "provider-a",
      "Personal A",
      "Alpha",
      Array.from({ length: 11 }, (_, index) =>
        model(`model-${index}`, `Model ${index}`),
      ),
    );
    const zeta = providerRow("provider-z", "Personal Z", "Zeta", [
      model("model-z", "Zulu"),
    ]);
    const rows = [
      ...zeta.models.map((info) => rawMatch(zeta, info)),
      ...alpha.models.map((info) => rawMatch(alpha, info)),
    ];
    const result = matchResult("ready", rows);
    const capped = groupModelMatches(result, 10);
    assert.equal(capped.total, 12);
    assert.equal(capped.visible, 10);
    assert.deepEqual(
      capped.providers.map(({ provider }) => provider),
      ["provider-a"],
    );
    assert.equal(capped.providers[0]?.states[0]?.total, 11);
    assert.equal(capped.providers[0]?.states[0]?.rows.length, 10);

    const all = groupModelMatches(result);
    assert.equal(all.visible, 12);
    assert.deepEqual(
      all.providers.map(({ provider }) => provider),
      ["provider-a", "provider-z"],
    );
    assert.deepEqual(
      all.providers.map((provider) =>
        provider.states.map(({ total }) => total),
      ),
      [[11], [1]],
    );
    assert.deepEqual(ids(rows), [
      "model-z",
      ...Array.from({ length: 11 }, (_, index) => `model-${index}`),
    ]);
  });
});
