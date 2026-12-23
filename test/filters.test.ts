// The typed-list to picker-predicate mapping: latest and regex exclusions compose, disabled entries do nothing,
// patterns match id or display name case-insensitively, and invalid stored patterns are skipped safely.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type {
  ModelInfo,
  ProviderId,
  ProviderRows,
} from "@earendil-works/pi-roam/v1/providers";

import { DEFAULT_FILTERS, type FilterSettings } from "../contract.ts";
import {
  exclusionRegex,
  filterModelRows,
  type FilterRuntime,
  filtersOf,
  matchesExclusion,
} from "../filters.ts";
import { createModelHistory } from "../history.ts";

/** One catalog model with independent id and display-name text. */
function model(id: string, name: string): ModelInfo {
  return {
    model: id as ModelInfo["model"],
    name,
    reasoning: false,
    contextWindow: 1000,
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  };
}

const provider: ProviderRows = {
  provider: "login" as ProviderId,
  name: "Login",
  providerName: "Provider",
  models: [
    model("mistral-large-2512", "Mistral Large 3"),
    model("mistral-large-latest", "Mistral Large (latest)"),
    model("other-model", "Another Model"),
  ],
};
const context = { workspace: undefined, agents: "new", choice: null } as const;

/** Whether every contributed predicate includes `at`. */
function included(
  settings: FilterSettings,
  at: number,
  row: ProviderRows = provider,
  runtime: FilterRuntime = {},
): boolean {
  return filtersOf(settings, runtime).every((filter) =>
    filter.include(row.models[at]!, row, context),
  );
}

describe("regex exclusion matching", () => {
  it("matches id and display name case-insensitively, with regex anchors and trimming", () => {
    assert.equal(
      matchesExclusion(provider.models[0]!, "  ^mistral large \\d+$  "),
      true,
    );
    assert.equal(matchesExclusion(provider.models[0]!, "LARGE-2512"), true);
    assert.equal(
      matchesExclusion(provider.models[0]!, "^Mistral Large \\d+$"),
      true,
    );
    assert.equal(
      matchesExclusion(provider.models[1]!, "^Mistral Large \\d+$"),
      false,
    );
    assert.equal(matchesExclusion(provider.models[0]!, "latest"), false);
  });

  it("treats blank and invalid patterns as no match", () => {
    assert.equal(matchesExclusion(provider.models[0]!, "   "), false);
    assert.equal(matchesExclusion(provider.models[0]!, "["), false);
    assert.equal(exclusionRegex("["), undefined);
    assert.equal(exclusionRegex("  "), undefined);
  });
});

describe("filter composition", () => {
  it("uses latest-only filtering by default", () => {
    assert.equal(included(DEFAULT_FILTERS, 0), false);
    assert.equal(included(DEFAULT_FILTERS, 1), true);
    assert.equal(included(DEFAULT_FILTERS, 2), true);
  });

  it("does nothing when the latest entry is disabled", () => {
    const settings: FilterSettings = {
      filters: [{ kind: "latest", enabled: false }],
    };
    assert.deepEqual(filtersOf(settings), []);
    assert.equal(included(settings, 0), true);
  });

  it("removes a model when any exclusion regex matches", () => {
    const settings: FilterSettings = {
      filters: [
        { kind: "exclude", enabled: true, pattern: "^Another" },
        { kind: "exclude", enabled: true, pattern: "Large 3$" },
      ],
    };
    assert.equal(included(settings, 0), false);
    assert.equal(included(settings, 1), true);
    assert.equal(included(settings, 2), false);
  });

  it("requires both latest and exclusion filters to pass", () => {
    const settings: FilterSettings = {
      filters: [
        { kind: "latest", enabled: true },
        { kind: "exclude", enabled: true, pattern: "latest" },
      ],
    };
    assert.equal(
      included(settings, 0),
      false,
      "latest rejects the old snapshot",
    );
    assert.equal(
      included(settings, 1),
      false,
      "exclusion rejects the latest alias",
    );
    assert.equal(
      included(settings, 2),
      true,
      "the unrelated model passes both",
    );
  });

  it("skips disabled entries and gives enabled entries unique names in list order", () => {
    const settings: FilterSettings = {
      filters: [
        { kind: "exclude", enabled: false, pattern: "ignored" },
        { kind: "latest", enabled: true },
        { kind: "exclude", enabled: true, pattern: "other" },
      ],
    };
    assert.deepEqual(
      filtersOf(settings).map(({ order, part }) => ({ part, order })),
      [
        { part: "andornaut.model-filter.latest-1", order: 101 },
        { part: "andornaut.model-filter.exclude-2", order: 102 },
      ],
    );
  });

  it("skips an invalid stored regex without hiding models or breaking other entries", () => {
    const settings: FilterSettings = {
      filters: [
        { kind: "exclude", enabled: true, pattern: "[" },
        { kind: "exclude", enabled: true, pattern: "^Another" },
      ],
    };
    assert.deepEqual(
      filtersOf(settings).map(({ part }) => part),
      ["andornaut.model-filter.exclude-1"],
    );
    assert.equal(included(settings, 0), true);
    assert.equal(included(settings, 2), false);
  });
});

describe("public picker row filtering", () => {
  it("preserves order and the input rows, keeps empty providers and always retains the current choice", () => {
    const filters = filtersOf(DEFAULT_FILTERS);
    const original = provider.models.map((each) => each.model);
    const filtered = filterModelRows([provider], filters, {
      provider: provider.provider,
      model: provider.models[0]!.model,
      thinking: "medium",
    });
    assert.deepEqual(
      filtered[0]!.models.map((each) => each.model),
      ["mistral-large-2512", "mistral-large-latest", "other-model"],
      "the current old snapshot survives latest filtering",
    );
    assert.deepEqual(
      provider.models.map((each) => each.model),
      original,
      "the input is unchanged",
    );

    const withoutChoice = filterModelRows([provider], filters, null);
    assert.deepEqual(
      withoutChoice[0]!.models.map((each) => each.model),
      ["mistral-large-latest", "other-model"],
    );

    const empty = filterModelRows(
      [provider],
      filtersOf({
        filters: [{ kind: "only", enabled: true, pattern: "no-match" }],
      }),
      null,
    );
    assert.equal(
      empty.length,
      1,
      "a provider with no visible models is not reordered or removed",
    );
    assert.equal(empty[0]!.models.length, 0);
  });
});

describe("provider scopes and only filters", () => {
  const mistral: ProviderRows = {
    ...provider,
    name: "Mistral",
    providerName: "Mistral",
  };
  const llama: ProviderRows = {
    ...provider,
    name: "llama.cpp",
    providerName: "llama.cpp",
  };

  it("applies latest only where its provider regex matches", () => {
    const settings: FilterSettings = {
      filters: [{ kind: "latest", enabled: true, provider: "^mistral$" }],
    };
    assert.equal(
      included(settings, 0, provider),
      true,
      "an unrelated account bypasses latest",
    );
    assert.equal(
      included(settings, 0, mistral),
      false,
      "Mistral applies latest to its original catalog",
    );
  });

  it("can exempt llama.cpp from latest with a negative provider scope", () => {
    const settings: FilterSettings = {
      filters: [
        { kind: "latest", enabled: true, provider: "^(?!llama\\.cpp$).*" },
      ],
    };
    assert.equal(
      included(settings, 0, llama),
      true,
      "llama.cpp unique models bypass latest",
    );
    assert.equal(
      included(settings, 0, mistral),
      false,
      "other providers still apply latest",
    );
  });

  it("simplifies provider lookaheads without changing their matches", () => {
    const names = [
      "",
      "mistral",
      "Mistral",
      "mistral-secondary",
      "llama.cpp",
      "llama.cpp-secondary",
      "anthropic",
      "openai",
    ];
    for (const name of names) {
      const row: ProviderRows = { ...provider, name, providerName: name };
      const oldLatest: FilterSettings = {
        filters: [
          { kind: "latest", enabled: true, provider: "^(?!llama\\.cpp$).*" },
        ],
      };
      const newLatest: FilterSettings = {
        filters: [
          { kind: "latest", enabled: true, provider: "^(?!llama\\.cpp$)" },
        ],
      };
      assert.equal(
        included(oldLatest, 0, row),
        included(newLatest, 0, row),
        `latest scope: ${name}`,
      );

      const oldOnly: FilterSettings = {
        filters: [
          {
            kind: "only",
            enabled: true,
            provider: "^(?!mistral$|llama\\.cpp$).*",
            pattern: "no-match",
          },
        ],
      };
      const newOnly: FilterSettings = {
        filters: [
          {
            kind: "only",
            enabled: true,
            provider: "^(?!(?:mistral|llama\\.cpp)$)",
            pattern: "no-match",
          },
        ],
      };
      assert.equal(
        included(oldOnly, 0, row),
        included(newOnly, 0, row),
        `only scope: ${name}`,
      );
    }
  });

  it("matches provider type names as well as account names", () => {
    const settings: FilterSettings = {
      filters: [
        {
          kind: "exclude",
          enabled: true,
          provider: "^provider$",
          pattern: "^Another",
        },
      ],
    };
    assert.equal(
      included(settings, 2, provider),
      false,
      "providerName is Provider",
    );
    assert.equal(
      included(settings, 2, mistral),
      true,
      "a different providerName bypasses the exclusion",
    );
  });

  it("keeps only matching models where an only filter applies", () => {
    const settings: FilterSettings = {
      filters: [
        {
          kind: "only",
          enabled: true,
          provider: "^login$",
          pattern: "another|latest",
        },
      ],
    };
    assert.equal(included(settings, 0, provider), false);
    assert.equal(included(settings, 1, provider), true);
    assert.equal(included(settings, 2, provider), true);
    assert.equal(
      included(settings, 0, mistral),
      true,
      "other providers bypass the only filter",
    );
  });

  it("skips invalid provider regexes without breaking other entries", () => {
    const settings: FilterSettings = {
      filters: [
        { kind: "latest", enabled: true, provider: "[" },
        { kind: "only", enabled: true, pattern: "another" },
      ],
    };
    assert.deepEqual(
      filtersOf(settings).map(({ part }) => part),
      ["andornaut.model-filter.only-1"],
    );
    assert.equal(included(settings, 0, provider), false);
    assert.equal(included(settings, 2, provider), true);
  });
});

describe("the requested provider configuration", () => {
  it("keeps Mistral 5 and all llama.cpp models, allows named families and excludes OpenAI Healthcare", () => {
    const settings: FilterSettings = {
      filters: [
        { kind: "latest", enabled: true, provider: "^(?!llama\\.cpp$)" },
        {
          kind: "only",
          enabled: true,
          provider: "^mistral$",
          pattern: "^mistral[- ]5\\b",
        },
        {
          kind: "only",
          enabled: true,
          provider: "^(?!(?:mistral|llama\\.cpp)$)",
          pattern:
            "(?:^|[^a-z])(?:fable|opus|sonnet|haiku|astra|sol|terra|luna)(?:$|[^a-z])",
        },
        {
          kind: "exclude",
          enabled: true,
          provider: "^openai$",
          pattern: "healthcare",
        },
      ],
    };
    const mistral: ProviderRows = {
      ...provider,
      name: "Mistral",
      providerName: "Mistral",
      models: [
        model("mistral-5-flash", "Mistral 5 Flash"),
        model("mistral-5-nano", "Mistral 5 Nano"),
        model("mistral-5", "Mistral 5"),
        model("mistral-large-latest", "Mistral Large (latest)"),
        model("codestral-latest", "Codestral"),
        model("mistral-50", "Mistral 50"),
      ],
    };
    assert.deepEqual(
      mistral.models.map((_, at) => included(settings, at, mistral)),
      [true, true, true, false, false, false],
    );

    const llama: ProviderRows = {
      ...provider,
      name: "llama.cpp",
      providerName: "llama.cpp",
      models: [
        model("llama-3-1-8b", "Llama 3.1 8B"),
        model("unique-model", "Unique Model"),
      ],
    };
    assert.deepEqual(
      llama.models.map((_, at) => included(settings, at, llama)),
      [true, true],
    );

    const anthropic: ProviderRows = {
      ...provider,
      name: "Anthropic",
      providerName: "Anthropic",
      models: [
        model("claude-opus-4-6", "Claude Opus 4.6"),
        model("claude-random-4-6", "Claude Random 4.6"),
        model("console-model", "Console Model"),
        model("fable-5-2", "Fable 5.2"),
      ],
    };
    assert.deepEqual(
      anthropic.models.map((_, at) => included(settings, at, anthropic)),
      [true, false, false, true],
    );

    const openai: ProviderRows = {
      ...provider,
      name: "OpenAI",
      providerName: "OpenAI",
      models: [
        model("gpt-6-3-astra", "GPT-6.3 Astra"),
        model("gpt-6-3-astra-healthcare", "GPT-6.3 Astra Healthcare"),
        model("gpt-6-2-sol", "GPT-6.2 Sol"),
        model("gpt-6-1-sol-healthcare", "GPT-6.1 Sol Healthcare"),
      ],
    };
    assert.deepEqual(
      openai.models.map((_, at) => included(settings, at, openai)),
      [true, false, true, false],
    );
  });
});

describe("best-effort recent filters", () => {
  const now = new Date("2026-06-15T12:00:00Z");
  const runtime = (): FilterRuntime => ({
    now: () => now,
    history: createModelHistory(),
  });

  it("uses full display-name dates and short id dates, and keeps unknown dates visible", () => {
    const row: ProviderRows = {
      ...provider,
      models: [
        model("foo", "Foo (2026-05-01)"),
        model("bar-20260228", "Bar"),
        model("baz-2603", "Baz"),
        model("unknown", "Unknown"),
      ],
    };
    const settings: FilterSettings = {
      filters: [
        { kind: "recent", enabled: true, months: 3, basis: "released" },
      ],
    };
    assert.equal(included(settings, 0, row, runtime()), true);
    assert.equal(included(settings, 1, row, runtime()), false);
    assert.equal(
      included(settings, 2, row, runtime()),
      true,
      "the cutoff calendar month is included",
    );
    assert.equal(
      included(settings, 3, row, runtime()),
      true,
      "unknown dates fail open",
    );
  });

  it("falls back to release date until a local definition actually changes", () => {
    const settings: FilterSettings = {
      filters: [{ kind: "recent", enabled: true, months: 6, basis: "updated" }],
    };
    const history = createModelHistory();
    const clock = (): FilterRuntime => ({ now: () => now, history });
    const original: ProviderRows = {
      ...provider,
      models: [model("foo-2501", "Foo")],
    };
    assert.equal(
      included(settings, 0, original, clock()),
      false,
      "old release fallback, first sight is not update",
    );

    const changed: ProviderRows = {
      ...original,
      models: [model("foo-2501", "Foo changed")],
    };
    assert.equal(
      included(settings, 0, changed, clock()),
      true,
      "the observed definition change is recent",
    );
  });

  it("honors provider scope and fails open for an invalid clock", () => {
    const settings: FilterSettings = {
      filters: [
        {
          kind: "recent",
          enabled: true,
          provider: "^login$",
          months: 1,
          basis: "released",
        },
      ],
    };
    const row: ProviderRows = {
      ...provider,
      models: [model("foo-2501", "Foo")],
    };
    assert.equal(included(settings, 0, row, runtime()), false);
    assert.equal(
      included(
        settings,
        0,
        { ...row, name: "Other", providerName: "Other" },
        runtime(),
      ),
      true,
    );
    assert.equal(
      included(settings, 0, row, {
        now: () => new Date("invalid"),
        history: createModelHistory(),
      }),
      true,
    );
  });

  it("excludes llama.cpp from the configured recent filter scope", () => {
    const settings: FilterSettings = {
      filters: [
        {
          kind: "recent",
          enabled: true,
          provider: "^(?!llama\\.cpp$)",
          months: 6,
          basis: "updated",
        },
      ],
    };
    const row: ProviderRows = {
      ...provider,
      models: [model("foo-2501", "Foo")],
    };
    assert.equal(
      included(
        settings,
        0,
        { ...row, name: "llama.cpp", providerName: "llama.cpp" },
        runtime(),
      ),
      true,
      "llama.cpp bypasses the recent filter",
    );
    assert.equal(
      included(
        settings,
        0,
        { ...row, name: "Mistral", providerName: "Mistral" },
        runtime(),
      ),
      false,
      "an in-scope provider still applies the recent window",
    );
  });
});
