// Active filter schemas, versioned legacy reads and the installation-wide Settings seed.
// Version 1 values migrate without Recent entries, while the active seed exactly matches Andornaut's documented
// current filters.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { checkValue } from "@earendil-works/pi-roam/v1";
import { readPreferenceValue } from "@earendil-works/pi-roam/v1/preferences";

import {
  DEFAULT_FILTERS,
  FilterSettings,
  type FilterSettingsV1,
  migrateFilterSettings,
  MODEL_FILTERS_READ,
  ModelFilters,
  ModelFiltersKind,
  ModelFiltersKindV1,
  ModelFiltersV1,
  SEED_FILTERS,
  SEED_FILTERS_V1,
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
          {
            kind: "recent",
            enabled: true,
            months: 6,
            basis: "updated",
          },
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
    assert.equal(ModelFilters.version, 2);
    assert.equal(ModelFiltersV1.version, 1);
    const stored = {
      filters: [{ kind: "exclude" as const, enabled: true, pattern: "old" }],
    };
    assert.deepEqual(
      readPreferenceValue(ModelFilters, { version: 2, value: stored }),
      stored,
    );
    assert.deepEqual(
      readPreferenceValue(ModelFilters, { version: 1, value: stored }),
      DEFAULT_FILTERS,
      "the wire reader does not migrate; the server applies the declared migration",
    );
    assert.deepEqual(
      readPreferenceValue(ModelFilters, { version: 0, value: stored }),
      DEFAULT_FILTERS,
    );
    assert.deepEqual(
      readPreferenceValue(ModelFilters, {
        version: 2,
        value: { filters: [{ kind: "exclude", pattern: "" }] },
      }),
      DEFAULT_FILTERS,
    );
    assert.deepEqual(
      readPreferenceValue(ModelFilters, {
        version: 2,
        value: {
          filters: [
            {
              kind: "recent" as const,
              enabled: true,
              months: 6,
              basis: "updated" as const,
            },
          ],
        },
      }),
      DEFAULT_FILTERS,
      "a removed kind falls back without deleting the stored personal value",
    );
  });

  it("migrates version 1 values without Recent entries or losing supported filters", () => {
    const old: FilterSettingsV1 = {
      filters: [
        { kind: "latest", enabled: true },
        { kind: "only", enabled: true, pattern: "opus|sonnet" },
        {
          kind: "recent",
          enabled: true,
          months: 6,
          basis: "updated",
        },
        { kind: "exclude", enabled: false, pattern: "old" },
      ],
    };
    assert.deepEqual(migrateFilterSettings(old, 1), {
      filters: [
        { kind: "latest", enabled: true },
        { kind: "only", enabled: true, pattern: "opus|sonnet" },
        { kind: "exclude", enabled: false, pattern: "old" },
      ],
    });
    assert.deepEqual(
      migrateFilterSettings(
        { filters: [{ kind: "exclude", enabled: true, pattern: "" }] },
        1,
      ),
      DEFAULT_FILTERS,
    );
    assert.throws(() => migrateFilterSettings(old, 2), RangeError);
    assert.deepEqual(SEED_FILTERS_V1.filters.at(-1), {
      kind: "recent",
      enabled: true,
      provider: "^(?!llama\\.cpp$)",
      months: 6,
      basis: "updated",
    });
  });
});

describe("the installation-wide Settings declaration", () => {
  it("uses the public kind name and reads only the shared filter list", () => {
    assert.equal(ModelFiltersKind.name, "andornaut.model-filter.settings");
    assert.equal(ModelFiltersKind.contract.version, 2);
    assert.equal(ModelFiltersKindV1.contract.version, 1);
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
          provider: "^(?!(?:mistral|mistral vibe|llama\\.cpp)$)",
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
          kind: "only",
          enabled: true,
          provider: "^mistral vibe$",
          pattern: "^(?:mistral[- ]5\\b|deepseek|zai-glm)",
        },
        {
          kind: "exclude",
          enabled: true,
          provider: "^openai$",
          pattern: "healthcare",
        },
      ],
    });
    assert.deepEqual(DEFAULT_FILTERS, {
      filters: [{ kind: "latest", enabled: true }],
    });
  });
});
