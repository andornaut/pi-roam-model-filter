// The pure latest-family and age-cutoff policy: real Mistral id shapes, distinct variants, clear version families,
// equal-version ties, conservative unknowns, explicit dates and option validation.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  explicitDate,
  hiddenModelIds,
  type ModelFilterOptions,
  type PolicyModel,
} from "../policy.ts";

/** Models named by their ids; display names do not affect the policy. */
function models(...ids: string[]): PolicyModel[] {
  return ids.map((model) => ({ model, name: model }));
}

/** The hidden original ids, sorted for comparison. */
function hidden(
  ids: readonly string[],
  options: ModelFilterOptions = {},
): string[] {
  return [...hiddenModelIds(models(...ids), options)].sort();
}

describe("latest-family filtering", () => {
  it("reduces the current Mistral catalog to latest aliases, newest clear versions and distinct variants", () => {
    const ids = [
      "codestral-latest",
      "codestral-2508",
      "deepseek-v4-1-flash-1017",
      "zai-glm-5-3",
      "zai-glm-5-3-flash",
      "zai-glm-5-4",
      "magistral-medium-latest",
      "ministral-14b-2512",
      "ministral-14b-latest",
      "ministral-3b-2512",
      "ministral-3b-latest",
      "ministral-8b-2512",
      "ministral-8b-latest",
      "mistral-5-flash",
      "mistral-5-nano",
      "mistral-large-latest",
      "mistral-large-2512",
      "mistral-large-4",
      "mistral-medium-latest",
      "mistral-medium-2604",
      "mistral-small-latest",
      "mistral-small-2603",
      "voxtral-small-2507",
      "voxtral-small-latest",
    ];
    assert.deepEqual(hidden(ids), [
      "codestral-2508",
      "ministral-14b-2512",
      "ministral-3b-2512",
      "ministral-8b-2512",
      "mistral-large-2512",
      "mistral-large-4",
      "mistral-medium-2604",
      "mistral-small-2603",
      "voxtral-small-2507",
      "zai-glm-5-3",
    ]);
  });

  it("does not erase a non-numeric variant, but applies latest within that variant", () => {
    assert.deepEqual(
      hidden(["gpt-5-latest", "gpt-5-2", "gpt-5-codex", "gpt-5-2-codex"]),
      ["gpt-5-2", "gpt-5-codex"],
      "the base alias hides its numeric snapshot; 5-2-codex remains as the newest codex variant",
    );
  });

  it("compares clear multi-part versions within one provider, family and variant", () => {
    assert.deepEqual(
      hidden([
        "anthropic/claude-opus-4-5",
        "anthropic/claude-opus-4-6",
        "anthropic/claude-sonnet-4-5",
        "gpt-5-1-codex",
        "gpt-5-2-codex",
        "gpt-5-2",
      ]),
      ["anthropic/claude-opus-4-5", "gpt-5-1-codex"],
    );
  });

  it("keeps equal newest versions and ambiguous single-integer-only families", () => {
    assert.deepEqual(
      hidden([
        "foo-5-2",
        "foo-5.2",
        "bar-5",
        "bar-5-0",
        "mistral-4-flash",
        "mistral-5-flash",
        "ministral-14b-2512",
      ]),
      [],
    );
  });

  it("applies latest across base integers and multi-part versions in one family and variant", () => {
    assert.deepEqual(
      hidden([
        "claude-opus-5",
        "claude-opus-5-5",
        "claude-opus-5-6",
        "claude-fable-5",
        "claude-fable-5-2",
        "gpt-5-6-luna",
        "gpt-6-luna",
        "foo-2",
        "foo-10",
        "mistral-5-flash",
        "mistral-5-nano",
      ]),
      ["claude-fable-5", "claude-opus-5", "claude-opus-5-5", "gpt-5-6-luna"],
    );
  });

  it("can disable superseded filtering without affecting the input", () => {
    const input = models("foo-5-1", "foo-5-2", "foo-2501");
    assert.deepEqual(hiddenModelIds(input, { latestOnly: false }), new Set());
    assert.deepEqual(
      input.map(({ model }) => model),
      ["foo-5-1", "foo-5-2", "foo-2501"],
    );
  });
});

describe("best-effort explicit dates", () => {
  it("recognizes full dates in ids and display names without guessing ambiguous numbers", () => {
    assert.deepEqual(explicitDate("foo-2026-03-01"), {
      year: 2026,
      month: 3,
      day: 1,
    });
    assert.deepEqual(explicitDate("Model (2024-11-20)"), {
      year: 2024,
      month: 11,
      day: 20,
    });
    assert.deepEqual(explicitDate("foo-20260301"), {
      year: 2026,
      month: 3,
      day: 1,
    });
    assert.deepEqual(explicitDate("foo-2026.03.01"), {
      year: 2026,
      month: 3,
      day: 1,
    });
    assert.deepEqual(explicitDate("foo-2603", true), { year: 2026, month: 3 });
    assert.equal(explicitDate("Model 2603"), undefined);
    assert.equal(explicitDate("foo-25-08", true), undefined);
    assert.equal(explicitDate("foo-2026-02-30"), undefined);
    assert.equal(explicitDate("foo-1899-01-01"), undefined);
  });
});

describe("age cutoff", () => {
  const now = new Date("2026-06-15T12:00:00Z");

  it("compares recognized release months with a calendar-month cutoff", () => {
    assert.deepEqual(
      hidden(
        [
          "foo-2603",
          "foo-2602",
          "foo-2512",
          "foo-20260301",
          "foo-20260228",
          "foo-2026-03-01",
          "foo-2026-02-28",
          "foo-latest",
          "foo-1017",
          "foo-9999",
        ],
        { latestOnly: false, maxAgeMonths: 3, now },
      ),
      ["foo-2026-02-28", "foo-20260228", "foo-2512", "foo-2602"],
    );
  });

  it("does not guess dates from ambiguous suffixes", () => {
    assert.deepEqual(
      hidden(["foo-1017", "foo-9999", "foo-25-08", "foo-latest"], {
        latestOnly: false,
        maxAgeMonths: 3,
        now,
      }),
      [],
    );
  });

  it("validates its options", () => {
    assert.throws(
      () => hidden(["foo-2501"], { maxAgeMonths: -1, now }),
      RangeError,
    );
    assert.throws(
      () => hidden(["foo-2501"], { maxAgeMonths: 1.5, now }),
      RangeError,
    );
    assert.throws(
      () => hidden(["foo-2501"], { maxAgeMonths: 3, now: new Date("invalid") }),
      RangeError,
    );
  });
});
