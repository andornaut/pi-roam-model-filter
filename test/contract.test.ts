// Shared filter schemas, the unchanged legacy preference reads and the installation Settings seed: old personal values
// remain readable for export, while the active seed exactly matches Andornaut's documented current filters.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { checkValue } from "@earendil-works/pi-roam/v1";
import { readPreferenceValue } from "@earendil-works/pi-roam/v1/preferences";

import {
  DEFAULT_FILTERS,
  FilterSettings,
  MODEL_FILTERS_READ,
  ModelFilters,
  ModelFiltersKind,
  SEED_FILTERS,
} from "../contract.ts";

describe("the inactive legacy model-filter preference", () => {
  it("accepts the default and typed entries", () => {
    assert.equal(checkValue(FilterSettings, DEFAULT_FILTERS), undefined);
    assert.equal(
      checkValue(FilterSettings, {
        filters: [
          { kind: "latest", enabled: true, provider: "^(?!llama\\.cpp$).*" },
          {
            kind: "exclude",
            enabled: false,
            provider: "^mistral$",
            pattern: "old",
          },
          { kind: "only", enabled: true, pattern: "opus|sonnet" },
          {
            kind: "recent",
            enabled: true,
            provider: "^anthropic$",
            months: 6,
            basis: "updated",
          },
        ],
      }),
      undefined,
    );
  });

  it("refuses blank exclusions, unknown kinds and oversized lists", () => {
    assert.ok(
      checkValue(FilterSettings, {
        filters: [{ kind: "exclude", enabled: true, pattern: "" }],
      }),
    );
    assert.ok(
      checkValue(FilterSettings, {
        filters: [{ kind: "unknown", enabled: true }],
      }),
    );
    assert.ok(
      checkValue(FilterSettings, {
        filters: [
          { kind: "recent", enabled: true, months: 0, basis: "released" },
        ],
      }),
    );
    assert.ok(
      checkValue(FilterSettings, {
        filters: [
          { kind: "recent", enabled: true, months: 6, basis: "unknown" },
        ],
      }),
    );
    assert.ok(
      checkValue(FilterSettings, {
        filters: Array.from({ length: 101 }, () => ({
          kind: "latest",
          enabled: true,
        })),
      }),
    );
  });

  it("keeps the original key and reads only its declared version and schema, else uses the default", () => {
    assert.equal(ModelFilters.name, "andornaut.model-filter.filters");
    const stored = {
      filters: [{ kind: "exclude" as const, enabled: true, pattern: "old" }],
    };
    assert.deepEqual(
      readPreferenceValue(ModelFilters, { version: 1, value: stored }),
      stored,
    );
    assert.deepEqual(
      readPreferenceValue(ModelFilters, { version: 0, value: stored }),
      DEFAULT_FILTERS,
    );
    assert.deepEqual(
      readPreferenceValue(ModelFilters, {
        version: 1,
        value: { filters: [{ kind: "exclude", pattern: "" }] },
      }),
      DEFAULT_FILTERS,
    );
  });
});

describe("the installation-wide Settings declaration", () => {
  it("uses the public kind name and reads only the shared filter list", () => {
    assert.equal(ModelFiltersKind.name, "andornaut.model-filter.settings");
    assert.deepEqual(MODEL_FILTERS_READ, ["filters"]);
  });

  it("seeds Andornaut's documented current filters without changing the legacy default", () => {
    assert.equal(checkValue(FilterSettings, SEED_FILTERS), undefined);
    assert.deepEqual(SEED_FILTERS, {
      filters: [
        {
          kind: "latest",
          enabled: true,
          provider: "^(?!llama\\.cpp$)",
        },
        {
          kind: "only",
          enabled: true,
          provider: "^(?!(?:mistral|llama\\.cpp)$)",
          pattern:
            "(?:^|[^a-z])(?:fable|opus|sonnet|haiku|astra|sol|terra|luna)(?:$|[^a-z])",
        },
        {
          kind: "only",
          enabled: true,
          provider: "^mistral$",
          pattern: "^mistral[- ]5\\b",
        },
        {
          kind: "exclude",
          enabled: true,
          provider: "^openai$",
          pattern: "healthcare",
        },
        {
          kind: "recent",
          enabled: true,
          provider: "^(?!llama\\.cpp$)",
          months: 6,
          basis: "updated",
        },
      ],
    });
    assert.deepEqual(DEFAULT_FILTERS, {
      filters: [{ kind: "latest", enabled: true }],
    });
  });
});
