// Pure single-entry preview matching: validation states, raw catalog order, provider scope and input immutability.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type {
  ModelInfo,
  ProviderId,
  ProviderRows,
} from "@earendil-works/pi-roam/v1/providers";

import {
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
});
