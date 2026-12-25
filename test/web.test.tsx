// The public ModelPicker replacement on page stand-ins: installation-wide Settings filters are reactive and
// discovered by kind, missing Settings fail open, the current choice survives, and the original provider rows are
// never edited.

import assert from "node:assert/strict";
import { afterEach, it } from "node:test";

import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import type {
  ModelInfo,
  ProviderId,
  ProviderRows,
} from "@earendil-works/pi-roam/v1/providers";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import {
  type PageStandIns,
  pageStandIns,
  standIn,
  standInValue,
} from "@earendil-works/pi-roam/v1/testing/page";
import {
  ModelPicker,
  type ModelPickerProps,
} from "@earendil-works/pi-roam/v1/web/providers";
import { waitFor } from "@testing-library/dom";

import {
  DEFAULT_FILTERS,
  type FilterSetting,
  ModelFiltersKind,
} from "../contract.ts";
import { messages } from "../messages.ts";
import web from "../web.tsx";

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
  provider: "mistral-login" as ProviderId,
  name: "Mistral",
  providerName: "Mistral",
  models: [
    model("mistral-large-2512", "Mistral Large 3"),
    model("mistral-large-latest", "Mistral Large (latest)"),
    model("other-model", "Another Model"),
  ],
};

function choice(index: number): ModelChoice {
  return {
    provider: provider.provider,
    model: provider.models[index]!.model,
    thinking: "medium",
  };
}

function Probe({
  addProvidersAt,
  rows = [provider],
  value,
}: {
  readonly addProvidersAt?: ModelPickerProps["addProvidersAt"];
  readonly value: ModelChoice | null;
  readonly rows?: readonly ProviderRows[];
}) {
  return (
    <ModelPicker
      addProvidersAt={addProvidersAt}
      models={rows}
      value={value}
      onChange={() => {}}
    />
  );
}

const pi = ids.workspace("pi");
const settings = ids.thing("settings", ModelFiltersKind);
let page: PageStandIns | undefined;
let stored: ReturnType<typeof standInValue<FilterSetting[]>> | undefined;
afterEach(async () => {
  await page?.close(context);
  // eslint-disable-next-line require-atomic-updates -- tests are sequential; cleanup owns this page
  page = undefined;
  stored = undefined;
});

async function openPicker(
  value: ModelChoice | null,
  rows: readonly ProviderRows[] = [provider],
  settingsCount = 1,
  addProvidersAt?: ModelPickerProps["addProvidersAt"],
): Promise<PageStandIns> {
  const filters = standInValue<FilterSetting[]>(DEFAULT_FILTERS.filters);
  stored = filters;
  page = await pageStandIns(
    {
      builtIns: ["things"],
      tree: {
        workspace: pi,
        kind: ids.kind("pi.things.pi"),
        name: "Pi",
        things: Array.from({ length: settingsCount }, (_, index) => ({
          thing:
            index === 0
              ? settings
              : ids.thing(`settings-${index}`, ModelFiltersKind),
          kind: ModelFiltersKind.name,
          name: "Model filters",
          ticks: ["read", "edit"],
        })),
      },
      serve: [
        standIn(ModelFiltersKind, ({ self }) => ({
          filters: () => filters.watch(self),
          configure: async (next) => {
            filters.set(next.filters);
            return next;
          },
        })),
      ],
      facets: [{ name: "andornaut.model-filter", facet: web }],
    },
    context,
  );
  page.render(
    <Probe addProvidersAt={addProvidersAt} value={value} rows={rows} />,
  );
  await page.user.click(
    await page.screen.findByRole("combobox", { name: "Model" }),
  );
  return page;
}

const optionIds = () =>
  [...document.querySelectorAll<HTMLElement>("[data-providers-model]")].map(
    (element) => element.getAttribute("data-providers-model"),
  );

const groupIds = () =>
  [...document.querySelectorAll<HTMLElement>("[data-providers-group]")].map(
    (element) => element.getAttribute("data-providers-group"),
  );

it("filters the public picker and follows shared Settings updates without editing the catalog", async () => {
  const standing = await openPicker(null);
  await waitFor(() =>
    assert.deepEqual(optionIds(), ["mistral-large-latest", "other-model"]),
  );

  stored!.set([{ kind: "exclude", enabled: true, pattern: "another" }]);
  await waitFor(() =>
    assert.deepEqual(optionIds(), [
      "mistral-large-2512",
      "mistral-large-latest",
    ]),
  );
  assert.deepEqual(
    provider.models.map((each) => each.model),
    ["mistral-large-2512", "mistral-large-latest", "other-model"],
  );
  assert.deepEqual(standing.errors, []);
});

it("fails open with the full catalog when the shared Settings thing is missing", async () => {
  const standing = await openPicker(null, [provider], 0);
  await waitFor(() =>
    assert.deepEqual(optionIds(), [
      "mistral-large-2512",
      "mistral-large-latest",
      "other-model",
    ]),
  );
  assert.deepEqual(standing.errors, []);
});

it("fails open instead of choosing arbitrarily when multiple shared Settings things exist", async () => {
  const standing = await openPicker(null, [provider], 2);
  await waitFor(() =>
    assert.deepEqual(optionIds(), [
      "mistral-large-2512",
      "mistral-large-latest",
      "other-model",
    ]),
  );
  assert.ok(await standing.screen.findByText(messages("multipleSettings")));
  assert.deepEqual(standing.errors, []);
});

it("sorts providers alphabetically while preserving model order within each provider", async () => {
  const zeta: ProviderRows = {
    ...provider,
    provider: "zeta" as ProviderId,
    name: "Zeta",
    providerName: "Zeta",
    models: [model("z-model", "Z Model")],
  };
  const alpha: ProviderRows = {
    ...provider,
    provider: "alpha" as ProviderId,
    name: "alpha",
    providerName: "alpha",
    models: [model("z-last", "Z Last"), model("a-first", "A First")],
  };
  await openPicker(null, [zeta, provider, alpha]);
  await waitFor(() =>
    assert.deepEqual(groupIds(), ["alpha", "mistral-login", "zeta"]),
  );
  assert.deepEqual(optionIds(), [
    "z-last",
    "a-first",
    "mistral-large-latest",
    "other-model",
    "z-model",
  ]);
  assert.deepEqual(page!.errors, []);
});

it("offers to add a provider when the original catalog is empty", async () => {
  const standing = await openPicker(null, [], 1, pi);
  assert.ok(document.querySelector("[data-providers-add-provider]"));
  assert.deepEqual(standing.errors, []);
});

it("explains when filters hide the whole catalog without offering to add a provider", async () => {
  const standing = await openPicker(null, [provider], 1, pi);
  stored!.set([{ kind: "only", enabled: true, pattern: "no-match" }]);
  await waitFor(() => assert.deepEqual(optionIds(), []));
  assert.ok(
    await standing.screen.findByText(
      "All models are hidden by model filters. Open Pi → Settings → Model filters to change them.",
    ),
  );
  assert.equal(document.querySelector("[data-providers-add-provider]"), null);
  assert.deepEqual(standing.errors, []);
});

it("always keeps the current choice even when a predicate rejects it", async () => {
  const standing = await openPicker(choice(0));
  await waitFor(() =>
    assert.deepEqual(optionIds(), [
      "mistral-large-2512",
      "mistral-large-latest",
      "other-model",
    ]),
  );

  stored!.set([{ kind: "exclude", enabled: true, pattern: "large" }]);
  await waitFor(() =>
    assert.deepEqual(optionIds(), ["mistral-large-2512", "other-model"]),
  );
  assert.deepEqual(standing.errors, []);
});
