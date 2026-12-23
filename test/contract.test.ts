// The personal preference's schema and versioned reads: the default is valid, blank exclusions and unknown filter
// kinds are refused, and an old or malformed stored value falls back to the default list.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkValue } from "@earendil-works/pi-roam/v1";
import { readPreferenceValue } from "@earendil-works/pi-roam/v1/preferences";
import { DEFAULT_FILTERS, FilterSettings, ModelFilters } from "../contract.ts";

describe("the model-filter preference", () => {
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

  it("reads only the declared version and schema, else uses the default", () => {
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
