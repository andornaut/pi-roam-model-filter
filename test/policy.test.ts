// The pure latest-family policy: real Mistral id shapes, distinct variants, clear version families,
// equal-version ties and conservative unknowns.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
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
