// Device-local definition history: first sight is not an update, property order is irrelevant, actual changes are
// timestamped, and persisted history survives a new page/history instance.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type {
  ModelInfo,
  ProviderId,
  ProviderRows,
} from "@earendil-works/pi-roam/v1/providers";

import { createModelHistory, type HistoryStorage } from "../history.ts";

function model(name = "Model"): ModelInfo {
  return {
    model: "foo-2601" as ModelInfo["model"],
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
  models: [model()],
};

function memoryStorage(): HistoryStorage & { value: () => string | null } {
  let value: string | null = null;
  return {
    getItem: () => value,
    setItem: (_key, next) => {
      value = next;
    },
    value: () => value,
  };
}

describe("best-effort model history", () => {
  it("records actual definition changes, not first sight or property order", () => {
    const storage = memoryStorage();
    const history = createModelHistory(storage);
    const first = new Date("2026-01-01T00:00:00Z");
    history.observe(provider, model(), first);
    assert.equal(
      history.updatedAt(provider, model()),
      undefined,
      "first sight is not an update",
    );

    history.observe(provider, model(), new Date("2026-01-02T00:00:00Z"));
    assert.equal(
      history.updatedAt(provider, model()),
      undefined,
      "an unchanged definition is not an update",
    );

    const reordered = {
      ...model(),
      cost: { cacheWrite: 0, cacheRead: 0, output: 0, input: 0 },
    };
    history.observe(provider, reordered, new Date("2026-01-03T00:00:00Z"));
    assert.equal(
      history.updatedAt(provider, reordered),
      undefined,
      "property order is stable",
    );

    const changedAt = new Date("2026-01-04T00:00:00Z");
    history.observe(provider, model("Changed"), changedAt);
    assert.equal(
      history.updatedAt(provider, model("Changed")),
      changedAt.getTime(),
    );
    history.flush();
    assert.ok(storage.value()?.includes('"version":1'));

    const restored = createModelHistory(storage);
    assert.equal(
      restored.updatedAt(provider, model("Changed")),
      changedAt.getTime(),
    );
    restored.observe(
      provider,
      model("Changed"),
      new Date("2026-01-05T00:00:00Z"),
    );
    assert.equal(
      restored.updatedAt(provider, model("Changed")),
      changedAt.getTime(),
    );
    restored.flush();
  });

  it("fails open with malformed or unwritable storage", () => {
    const storage = memoryStorage();
    storage.setItem("andornaut.model-filter.history.v1", "not json");
    const history = createModelHistory(storage);
    assert.doesNotThrow(() => history.observe(provider, model()));
    assert.equal(history.updatedAt(provider, model()), undefined);

    const unwritable = createModelHistory({
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    });
    assert.doesNotThrow(() => {
      unwritable.observe(provider, model());
      unwritable.flush();
    });
  });
});
