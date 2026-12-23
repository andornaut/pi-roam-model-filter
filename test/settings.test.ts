// The installation-wide Settings thing on a real kind server: explicit export-shaped seed input, atomic whole-list
// writes, schema refusals and reader permissions. No personal preference is read or changed.

import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { fileURLToPath } from "node:url";

import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import {
  type KindServer,
  kindServer,
} from "@earendil-works/pi-roam/v1/testing";

import {
  type FilterSettings,
  ModelFiltersKind,
  SEED_FILTERS,
} from "../contract.ts";
import { modelFilterPlugin } from "../plugin.ts";
import server from "../server.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

let k: KindServer<typeof ModelFiltersKind> | undefined;

beforeEach(async () => {
  k = await kindServer(
    { name: modelFilterPlugin.name, root: ROOT, server },
    ModelFiltersKind,
    context,
  );
});

afterEach(() => k?.close());

it("seeds the exported filter shape and replaces the whole list atomically", async () => {
  assert.ok(k);
  const ann = await k.person("Ann");
  const settings = await k.thingIn(k.pi, "Model filters", SEED_FILTERS);
  await k.role(k.pi, settings, { kind: "person", person: ann.person }, "admin");
  await k.holding(ann, k.pi, settings, async (ref, ctx) => {
    assert.deepEqual(ref.filters!.value, SEED_FILTERS.filters);
    const next: FilterSettings = {
      filters: [
        { kind: "latest", enabled: false },
        { kind: "exclude", enabled: true, pattern: "healthcare" },
      ],
    };
    assert.deepEqual(await ref.configure!(next, ctx), next);
    assert.deepEqual(ref.filters!.value, next.filters);
  });
});

it("accepts a different explicit export as make input without touching the declared seed", async () => {
  assert.ok(k);
  const ann = await k.person("Ann");
  const exported: FilterSettings = {
    filters: [{ kind: "only", enabled: true, pattern: "opus|sonnet" }],
  };
  const settings = await k.thingIn(k.pi, "Exported filters", exported);
  await k.role(k.pi, settings, { kind: "person", person: ann.person }, "admin");
  await k.holding(ann, k.pi, settings, async (ref) => {
    assert.deepEqual(ref.filters!.value, exported.filters);
  });
  assert.deepEqual(ModelFiltersKind.info.seed, {
    name: "Model filters",
    input: SEED_FILTERS,
  });
});

it("refuses a schema-invalid replacement without changing the stored list", async () => {
  assert.ok(k);
  const ann = await k.person("Ann");
  const settings = await k.thingIn(k.pi, "Model filters", SEED_FILTERS);
  await k.role(k.pi, settings, { kind: "person", person: ann.person }, "admin");
  await k.holding(ann, k.pi, settings, async (ref, ctx) => {
    await assert.rejects(
      ref.configure!(
        {
          filters: [{ kind: "exclude", enabled: true, pattern: "" }],
        },
        ctx,
      ),
    );
    assert.deepEqual(ref.filters!.value, SEED_FILTERS.filters);
  });
});

it("gives a reader the shared list but no configure method", async () => {
  assert.ok(k);
  const bob = await k.person("Bob");
  const settings = await k.thingIn(k.pi, "Model filters", SEED_FILTERS);
  await k.role(
    k.pi,
    settings,
    { kind: "person", person: bob.person },
    "viewer",
  );
  await k.holding(bob, k.pi, settings, async (ref) => {
    assert.deepEqual(ref.filters!.value, SEED_FILTERS.filters);
    assert.equal(ref.configure, undefined);
  });
});
