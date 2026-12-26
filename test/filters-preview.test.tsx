// Saved-entry previews through public ThingPart: live counts, native details, draft guards and catalog states.

import assert from "node:assert/strict";
import { afterEach, it } from "node:test";

import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { SessionModels } from "@earendil-works/pi-roam/v1/providers";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import {
  type PageStandIns,
  pageStandIns,
  standIn,
  standInValue,
} from "@earendil-works/pi-roam/v1/testing/page";
import { ThingPart } from "@earendil-works/pi-roam/v1/web";
import { fireEvent, waitFor, within } from "@testing-library/dom";
import type { ReactNode } from "react";

import {
  type FilterSetting,
  type FilterSettings,
  ModelFiltersKind,
} from "../contract.ts";
import web from "../web.tsx";
import {
  catalogStandIns,
  type CatalogState,
  modelInfo,
  providerRow,
  readyCatalog,
} from "./provider-catalog-stand-ins.ts";

const pi = ids.workspace("pi");
const settings = ids.thing("settings", ModelFiltersKind);
const embedded = <ThingPart part="Settings" thing={settings} workspace={pi} />;

type FilterValue = ReturnType<typeof standInValue<FilterSetting[]>>;

let page: PageStandIns | undefined;
let stored: FilterValue | undefined;
afterEach(async () => {
  await page?.close(context);
  // eslint-disable-next-line require-atomic-updates -- tests are sequential; cleanup owns this page
  page = undefined;
  stored = undefined;
});

async function opened(
  filters: FilterSetting[],
  catalog: CatalogState = { kind: "ready", rows: [] },
  writeGate?: Promise<void>,
  node: ReactNode = embedded,
): Promise<PageStandIns> {
  const value = standInValue<FilterSetting[]>(filters);
  stored = value;
  page = await pageStandIns(
    {
      builtIns: ["things"],
      tree: {
        workspace: pi,
        kind: ids.kind("pi.things.pi"),
        name: "Pi",
        things: [
          {
            thing: settings,
            kind: ModelFiltersKind.name,
            name: "Model filters",
            ticks: ["read", "edit"],
          },
        ],
      },
      serve: [
        standIn(ModelFiltersKind, ({ self }) => ({
          filters: () => value.watch(self),
          configure: async (next) => {
            if (writeGate !== undefined) {
              await writeGate;
            }
            value.set(next.filters);
            return next;
          },
        })),
        ...catalogStandIns(catalog),
      ],
      facets: [{ name: "andornaut.model-filter", facet: web }],
    },
    context,
  );
  if (catalog.kind === "failed") {
    page.behavior.failHolds(SessionModels, catalog.error);
  }
  page.render(node);
  await page.screen.findByText("Filters");
  return page;
}

const catalog = readyCatalog([
  providerRow("mistral-login", "Mistral Personal", "Mistral", [
    modelInfo("mistral-large-2512", "Mistral Large 3"),
    modelInfo("mistral-large-latest", "Mistral Large (latest)"),
    modelInfo("other-model", "Another Model"),
  ]),
  providerRow("anthropic-login", "Anthropic Personal", "Anthropic", [
    modelInfo("claude-opus-4-5", "Claude Opus 4.5"),
    modelInfo("claude-sonnet-4-5", "Claude Sonnet 4.5"),
  ]),
]);

const longCatalog = () =>
  readyCatalog([
    providerRow(
      "provider-one",
      "Personal One",
      "Provider One",
      Array.from({ length: 11 }, (_, index) =>
        modelInfo(`model-${index}`, `Model ${index}`),
      ),
    ),
  ]);

const writes = (on: PageStandIns) =>
  on.log.calls.filter(({ method }) => method === "configure");
const filterRows = () => [
  ...document.querySelectorAll<HTMLElement>("[data-filter-index]"),
];
const modelRegex = (index: number) =>
  document.querySelector<HTMLInputElement>(
    `[data-model-regex-index='${index}']`,
  )!;
const providerRegex = (index: number) =>
  document.querySelector<HTMLInputElement>(`[data-provider-index='${index}']`)!;
const enabled = (index: number) =>
  document.querySelector<HTMLElement>(`[data-filter-enabled='${index}']`)!;
const latestEnabled = () =>
  document.querySelector<HTMLElement>("[data-latest-enabled]")!;
const removeButton = (index: number) =>
  document.querySelector<HTMLButtonElement>(`[data-remove-filter='${index}']`)!;
const kindSelect = () =>
  document.querySelector<HTMLSelectElement>("[data-add-filter-kind]")!;
const preview = (index: number) =>
  document.querySelector<HTMLElement>(
    `[data-filter-match-preview='${index}']`,
  )!;
const previewSummary = (index: number) =>
  preview(index).querySelector<HTMLElement>("[data-match-summary]");
const previewDetails = (index: number) =>
  preview(index).querySelector<HTMLDetailsElement>("details")!;
const previewItems = (index: number) => [
  ...preview(index).querySelectorAll<HTMLElement>("[data-match-model]"),
];
const showAllButton = (index: number) =>
  preview(index).querySelector<HTMLButtonElement>("[data-show-all-matches]")!;
const modelIds = (index: number) =>
  previewItems(index)
    .map((item) => item.getAttribute("data-match-model"))
    .sort();

async function expandPreview(on: PageStandIns, index: number) {
  const details = previewDetails(index);
  if (!details.open) {
    await on.user.click(previewSummary(index)!);
  }
}

function assertFollowing(before: HTMLElement, after: HTMLElement) {
  assert.ok(
    before.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING,
  );
}

const onlyHelp = [
  "If this entry is enabled, matching in-scope models satisfy this only filter",
  "and nonmatching in-scope models are hidden by it.",
  "Other enabled filters still apply.",
].join(" ");

it("shows live singular and plural counts while collapsed in native details", async () => {
  const on = await opened(
    [
      { kind: "latest", enabled: true },
      { kind: "exclude", enabled: true, pattern: "mistral" },
      { kind: "only", enabled: true, pattern: "opus" },
    ],
    catalog,
  );
  await waitFor(() => {
    assert.equal(previewSummary(1)?.textContent, "2 matches");
    assert.equal(previewSummary(2)?.textContent, "1 match");
  });
  assert.equal(previewDetails(1).open, false);
  assert.equal(previewDetails(2).open, false);
  on.screen.getByText(
    "Match previews use the unfiltered catalog of models offered to new sessions.",
  );
  assertFollowing(providerRegex(1), preview(1));
  assertFollowing(preview(1), enabled(1));
  assertFollowing(enabled(1), removeButton(1));
  assert.equal(
    document.querySelector("[data-latest-filter] [data-filter-match-preview]"),
    null,
  );

  await on.user.selectOptions(kindSelect(), "exclude");
  const add = document.querySelector<HTMLElement>("[data-add-filter-section]")!;
  assert.equal(add.querySelector("[data-filter-match-preview]"), null);

  await expandPreview(on, 1);
  assert.equal(previewDetails(1).open, true);
  assert.equal(previewItems(1).length, 2);
  within(preview(1)).getByText(
    "If this entry is enabled, matching in-scope models would be hidden by this exclusion filter.",
  );
  assert.match(preview(1).textContent ?? "", /Account: Mistral Personal/);
  assert.equal(writes(on).length, 0);
  assert.deepEqual(on.errors, []);
});

it("shows disabled would-match counts and applies enabled changes immediately", async () => {
  const on = await opened(
    [
      { kind: "exclude", enabled: false, pattern: "opus" },
      { kind: "exclude", enabled: false, pattern: "mistral" },
    ],
    catalog,
  );
  await waitFor(() => {
    assert.equal(
      previewSummary(0)?.textContent,
      "Disabled, would match 1 model",
    );
    assert.equal(
      previewSummary(1)?.textContent,
      "Disabled, would match 2 models",
    );
  });
  assert.equal(preview(0).dataset.matchState, "disabled");
  assert.equal(previewDetails(0).open, false);

  fireEvent.click(enabled(0));
  assert.equal(previewSummary(0)?.textContent, "1 match");
  assert.equal(preview(0).dataset.matchState, "ready");
  await waitFor(() => assert.equal(writes(on).length, 1));
  await waitFor(() => assert.equal(preview(0).hasAttribute("inert"), false));
  assert.equal(
    previewSummary(1)?.textContent,
    "Disabled, would match 2 models",
  );
  assert.deepEqual(on.errors, []);
});

it("keeps row-structure changes immediate", async () => {
  const on = await opened(
    [{ kind: "exclude", enabled: true, pattern: "opus" }],
    catalog,
  );
  await waitFor(() => assert.equal(previewSummary(0)?.textContent, "1 match"));

  stored!.set([
    { kind: "exclude", enabled: true, pattern: "opus" },
    { kind: "only", enabled: true, pattern: "mistral" },
  ]);
  await waitFor(() => assert.equal(filterRows().length, 2));
  assert.equal(previewSummary(1)?.textContent, "2 matches");
  assert.equal(preview(1).dataset.matchState, "ready");

  stored!.set([{ kind: "exclude", enabled: true, pattern: "opus" }]);
  await waitFor(() => assert.equal(filterRows().length, 1));
  assert.equal(previewSummary(0)?.textContent, "1 match");
  assert.equal(preview(0).dataset.matchState, "ready");
  assert.equal(writes(on).length, 0);
  assert.deepEqual(on.errors, []);
});

it("debounces model and provider text and invalidates stale draft timers", async () => {
  const on = await opened(
    [{ kind: "exclude", enabled: true, pattern: "mistral" }],
    catalog,
  );
  await waitFor(() =>
    assert.equal(previewSummary(0)?.textContent, "2 matches"),
  );

  fireEvent.input(modelRegex(0), { target: { value: "opus" } });
  assert.equal(preview(0).dataset.matchState, "updating");
  fireEvent.input(modelRegex(0), { target: { value: "sonnet" } });
  assert.equal(preview(0).dataset.matchState, "updating");
  await waitFor(() => assert.equal(previewSummary(0)?.textContent, "1 match"));
  await expandPreview(on, 0);
  assert.deepEqual(modelIds(0), ["claude-sonnet-4-5"]);

  fireEvent.input(providerRegex(0), { target: { value: "^Mistral$" } });
  assert.equal(preview(0).dataset.matchState, "updating");
  await waitFor(() =>
    assert.equal(previewSummary(0)?.textContent, "0 matches"),
  );
  on.screen.getByText("No models offered to new sessions match this pattern.");

  fireEvent.input(providerRegex(0), { target: { value: "^Anthropic$" } });
  assert.equal(preview(0).dataset.matchState, "updating");
  await waitFor(() => assert.equal(previewSummary(0)?.textContent, "1 match"));
  assert.deepEqual(modelIds(0), ["claude-sonnet-4-5"]);
  assert.equal(writes(on).length, 0);
  assert.deepEqual(on.errors, []);
});

it("refreshes on blur immediately, invalidates older timers and keeps the existing commit", async () => {
  const on = await opened(
    [{ kind: "exclude", enabled: true, pattern: "mistral" }],
    catalog,
  );
  await waitFor(() =>
    assert.equal(previewSummary(0)?.textContent, "2 matches"),
  );

  fireEvent.input(modelRegex(0), { target: { value: "opus" } });
  assert.equal(preview(0).dataset.matchState, "updating");
  fireEvent.focusOut(modelRegex(0));
  await waitFor(() => {
    assert.equal(preview(0).dataset.matchState, "ready");
    assert.equal(previewSummary(0)?.textContent, "1 match");
  });
  await waitFor(() => assert.equal(writes(on).length, 1));
  assert.deepEqual(writes(on)[0]?.args as FilterSettings, {
    filters: [{ kind: "exclude", enabled: true, pattern: "opus" }],
  });

  await new Promise<void>((resolve) => {
    setTimeout(resolve, 250);
  });
  assert.equal(previewSummary(0)?.textContent, "1 match");
  assert.equal(preview(0).dataset.matchState, "ready");
  assert.deepEqual(on.errors, []);
});

it("caps at ten and opens or expands a dirty draft without configure writes", async () => {
  const on = await opened(
    [{ kind: "exclude", enabled: true, pattern: "^model-" }],
    longCatalog(),
  );
  await waitFor(() =>
    assert.equal(previewSummary(0)?.textContent, "11 matches"),
  );
  assert.equal(previewDetails(0).open, false);

  fireEvent.input(modelRegex(0), { target: { value: "^model" } });
  assert.equal(preview(0).dataset.matchState, "updating");
  await waitFor(() => assert.equal(preview(0).dataset.matchState, "ready"));

  await on.user.click(modelRegex(0));
  await on.user.click(previewSummary(0)!);
  assert.equal(previewDetails(0).open, true);
  assert.equal(previewItems(0).length, 10);
  assert.equal(showAllButton(0).textContent, "Show all 11 models");
  assert.equal(writes(on).length, 0);

  await on.user.click(modelRegex(0));
  await on.user.click(showAllButton(0));
  assert.equal(previewItems(0).length, 11);
  assert.equal(showAllButton(0).textContent, "Show fewer");
  assert.equal(showAllButton(0).getAttribute("aria-expanded"), "true");
  assert.equal(writes(on).length, 0);

  await on.user.click(modelRegex(0));
  await on.user.click(showAllButton(0));
  assert.equal(previewItems(0).length, 10);
  assert.equal(showAllButton(0).textContent, "Show all 11 models");
  assert.equal(showAllButton(0).getAttribute("aria-expanded"), "false");
  assert.equal(writes(on).length, 0);
  assert.deepEqual(on.errors, []);
});

it("uses the exact blank and invalid regex sentences without writes", async () => {
  const on = await opened([
    { kind: "exclude", enabled: true, pattern: "   " },
    { kind: "only", enabled: true, pattern: "[" },
    {
      kind: "exclude",
      enabled: true,
      pattern: "mistral",
      provider: "[",
    },
  ]);
  await waitFor(() => {
    assert.equal(preview(0).dataset.matchState, "blank");
    assert.equal(preview(1).dataset.matchState, "invalid-model");
    assert.equal(preview(2).dataset.matchState, "invalid-provider");
  });
  on.screen.getByText("Enter a model regex to preview matches.");
  on.screen.getByText("Enter a valid JavaScript regular expression.");
  on.screen.getByText("Enter a valid provider regular expression.");
  assert.equal(writes(on).length, 0);
  assert.deepEqual(on.errors, []);
});

it("shows the exact zero-match wording in a nonempty catalog", async () => {
  const on = await opened(
    [{ kind: "exclude", enabled: true, pattern: "missing" }],
    catalog,
  );
  await waitFor(() =>
    assert.equal(previewSummary(0)?.textContent, "0 matches"),
  );
  await expandPreview(on, 0);
  on.screen.getByText("No models offered to new sessions match this pattern.");
  assert.equal(writes(on).length, 0);
  assert.deepEqual(on.errors, []);
});

it("shows the exact empty-catalog wording", async () => {
  const on = await opened([
    { kind: "exclude", enabled: true, pattern: "missing" },
  ]);
  await waitFor(() =>
    assert.equal(previewSummary(0)?.textContent, "0 matches"),
  );
  await expandPreview(on, 0);
  on.screen.getByText("No models are offered to new sessions.");
  assert.equal(writes(on).length, 0);
  assert.deepEqual(on.errors, []);
});

it("shows the exact loading wording", async () => {
  const on = await opened(
    [{ kind: "exclude", enabled: true, pattern: "model" }],
    { kind: "loading" },
  );
  await on.screen.findByText("Checking model matches...");
  assert.equal(preview(0).dataset.matchState, "loading");
  assert.equal(writes(on).length, 0);
  assert.deepEqual(on.errors, []);
});

it("shows the exact unavailable wording and hold reason", async () => {
  const on = await opened(
    [{ kind: "exclude", enabled: true, pattern: "model" }],
    { kind: "unavailable" },
  );
  await on.screen.findByText(
    "Model matches are unavailable. The models here aren't given to you.",
  );
  assert.equal(preview(0).dataset.matchState, "unavailable");
  assert.equal(writes(on).length, 0);
  assert.deepEqual(on.errors, []);
});

it("shows the exact failed wording and hold reason", async () => {
  const on = await opened(
    [{ kind: "exclude", enabled: true, pattern: "model" }],
    { kind: "failed", error: "catalog refused" },
  );
  await on.screen.findByText("Model matches are unavailable. catalog refused");
  assert.equal(preview(0).dataset.matchState, "failed");
  assert.equal(writes(on).length, 0);
  assert.deepEqual(on.errors, []);
});

it("keeps only effects explanatory without composing other filters", async () => {
  const on = await opened(
    [
      { kind: "only", enabled: true, pattern: "opus" },
      { kind: "exclude", enabled: true, pattern: "opus" },
    ],
    catalog,
  );
  await waitFor(() => {
    assert.equal(previewSummary(0)?.textContent, "1 match");
    assert.equal(previewSummary(1)?.textContent, "1 match");
  });
  await expandPreview(on, 0);
  await expandPreview(on, 1);
  within(preview(0)).getByText(onlyHelp);
  assert.deepEqual(modelIds(0), ["claude-opus-4-5"]);
  assert.deepEqual(modelIds(1), ["claude-opus-4-5"]);
  assert.equal(writes(on).length, 0);
  assert.deepEqual(on.errors, []);
});

it("keeps counts read-only and expansion controls inert", async () => {
  const on = await opened(
    [{ kind: "exclude", enabled: true, pattern: "^model-" }],
    longCatalog(),
    undefined,
    <ThingPart part="Settings" readOnly thing={settings} workspace={pi} />,
  );
  await waitFor(() =>
    assert.equal(previewSummary(0)?.textContent, "11 matches"),
  );
  assert.equal(previewDetails(0).open, false);
  assert.equal(
    document.querySelector("[data-model-filters]")?.hasAttribute("inert"),
    true,
  );
  assert.equal(preview(0).hasAttribute("inert"), true);
  assert.equal(showAllButton(0).disabled, true);
  assert.equal(showAllButton(0).textContent, "Show all 11 models");
  assert.equal(writes(on).length, 0);
  assert.deepEqual(on.errors, []);
});

it("preserves pending locks without adding preview writes", async () => {
  const gate = Promise.withResolvers<undefined>();
  const on = await opened(
    [
      { kind: "latest", enabled: true },
      { kind: "exclude", enabled: true, pattern: "^model-" },
    ],
    longCatalog(),
    gate.promise,
  );
  await waitFor(() =>
    assert.equal(previewSummary(1)?.textContent, "11 matches"),
  );
  await expandPreview(on, 1);
  assert.equal(previewItems(1).length, 10);

  await on.user.click(latestEnabled());
  await waitFor(() => assert.equal(writes(on).length, 1));
  await waitFor(() => assert.equal(preview(1).hasAttribute("inert"), true));
  assert.equal(showAllButton(1).disabled, true);
  fireEvent.click(showAllButton(1));
  assert.equal(previewItems(1).length, 10);
  assert.equal(writes(on).length, 1);

  gate.resolve(undefined);
  await waitFor(() => assert.equal(preview(1).hasAttribute("inert"), false));
  assert.equal(showAllButton(1).disabled, false);
  assert.equal(writes(on).length, 1);
  assert.deepEqual(on.errors, []);
});
