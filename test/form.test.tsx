// The installation-wide form through public ThingPart: labeled model/provider fields, atomic writes, outside updates,
// and read-only behavior for missing Edit, embedding and kept rows.

import assert from "node:assert/strict";
import { afterEach, it } from "node:test";

import {
  BACKGROUND_CONTEXT as context,
  type KeptFrom,
} from "@earendil-works/pi-roam/v1";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import {
  type PageStandIns,
  pageStandIns,
  standIn,
  standInValue,
} from "@earendil-works/pi-roam/v1/testing/page";
import { ThingPart } from "@earendil-works/pi-roam/v1/web";
import { waitFor, within } from "@testing-library/dom";
import type { ReactNode } from "react";

import {
  DEFAULT_FILTERS,
  type FilterSetting,
  type FilterSettings,
  ModelFiltersKind,
} from "../contract.ts";
import web from "../web.tsx";

const pi = ids.workspace("pi");
const settings = ids.thing("settings", ModelFiltersKind);
const embedded = <ThingPart part="Settings" thing={settings} workspace={pi} />;

let page: PageStandIns | undefined;
let stored: ReturnType<typeof standInValue<FilterSetting[]>> | undefined;
afterEach(async () => {
  await page?.close(context);
  // eslint-disable-next-line require-atomic-updates -- tests are sequential; cleanup owns this page
  page = undefined;
  stored = undefined;
});

/** Open the registered Settings part with a kind-discovered row and a live stand-in filter list. */
async function opened(
  node: ReactNode = embedded,
  ticks: readonly string[] = ["read", "edit"],
  kept: KeptFrom | null = null,
): Promise<PageStandIns> {
  const value = standInValue<FilterSetting[]>(DEFAULT_FILTERS.filters);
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
            ticks,
            kept,
          },
        ],
      },
      serve: [
        standIn(ModelFiltersKind, ({ self }) => ({
          filters: () => value.watch(self),
          configure: async (next) => {
            value.set(next.filters);
            return next;
          },
        })),
      ],
      facets: [{ name: "andornaut.model-filter", facet: web }],
    },
    context,
  );
  page.render(node);
  await page.screen.findByText("Latest versions only");
  return page;
}

const button = (selector: string) =>
  document.querySelector<HTMLButtonElement>(selector)!;
const input = () =>
  document.querySelector<HTMLInputElement>("[data-exclusion-input]");
const writes = () =>
  (page?.log.calls ?? []).filter(({ method }) => method === "configure");
const saved = (): FilterSettings => {
  const call = writes().at(-1);
  return call === undefined ? DEFAULT_FILTERS : (call.args as FilterSettings);
};
const modelRegex = (index: number) =>
  document.querySelector<HTMLInputElement>(
    `[data-model-regex-index='${index}']`,
  );
const kindSelect = () =>
  document.querySelector<HTMLSelectElement>("[data-add-filter-kind]")!;
const addProvider = () =>
  document.querySelector<HTMLInputElement>("[data-add-provider]");
const choose = async (
  on: PageStandIns,
  kind: "exclude" | "only" | "recent",
) => {
  await on.user.selectOptions(kindSelect(), kind);
};

it("rejects blank, invalid and duplicate regexes, then adds, trims and saves a valid pattern", async () => {
  const on = await opened();
  await choose(on, "exclude");
  assert.equal(input(), on.screen.getByLabelText("Model regex (exclusion)"));
  await on.user.click(button("[data-add-filter]"));
  await on.screen.findByText("Model regex (exclusion) cannot be blank.");
  assert.equal(writes().length, 0);
  assert.equal(document.querySelector("[data-filter-index]"), null);

  await on.user.type(input()!, "[[");
  await on.user.click(button("[data-add-filter]"));
  await on.screen.findByText("Enter a valid JavaScript regular expression.");
  assert.equal(writes().length, 0);
  assert.equal(document.querySelector("[data-filter-index]"), null);

  await on.user.clear(input()!);
  await on.user.type(input()!, "  ^Mistral Large \\d+$  ");
  await on.user.click(button("[data-add-filter]"));
  await on.screen.findByText("Hide matching model IDs or names.");
  assert.equal(modelRegex(1)?.value, "^Mistral Large \\d+$");
  assert.equal(input(), null);
  assert.equal(kindSelect().value, "");
  await choose(on, "exclude");
  await on.user.type(input()!, "^Mistral Large \\d+$");
  await on.user.click(button("[data-add-filter]"));
  await on.screen.findByText("That filter is already in the list.");
  assert.equal(writes().length, 0);

  await on.user.click(button("[data-save-filters]"));
  await waitFor(() => assert.equal(writes().length, 1));
  assert.deepEqual(saved(), {
    filters: [
      { kind: "latest", enabled: true },
      { kind: "exclude", enabled: true, pattern: "^Mistral Large \\d+$" },
    ],
  });
  await waitFor(() =>
    assert.equal(button("[data-save-filters]").disabled, true),
  );
  assert.deepEqual(on.errors, []);
});

it("saves the latest toggle and removals, and cancel clears the regex draft", async () => {
  const on = await opened();
  await on.user.click(button("[data-latest-enabled]"));
  await on.user.click(button("[data-save-filters]"));
  await waitFor(() => assert.equal(writes().length, 1));
  assert.deepEqual(saved(), { filters: [{ kind: "latest", enabled: false }] });

  await choose(on, "exclude");
  await on.user.type(input()!, "discard me");
  await on.user.click(button("[data-cancel-filters]"));
  await waitFor(() => assert.equal(input(), null));
  assert.equal(kindSelect().value, "");
  assert.equal(writes().length, 1);
  assert.equal(document.querySelector("[data-filter-index]"), null);

  await choose(on, "exclude");
  await on.user.type(input()!, "remove me");
  await on.user.click(button("[data-add-filter]"));
  await on.user.click(button("[data-save-filters]"));
  await waitFor(() => assert.equal(writes().length, 2));
  await on.user.click(button('[data-remove-filter="1"]'));
  await on.user.click(button("[data-save-filters]"));
  await waitFor(() => assert.equal(writes().length, 3));
  assert.deepEqual(saved(), { filters: [{ kind: "latest", enabled: false }] });
  assert.deepEqual(on.errors, []);
});

it("labels and saves provider-scoped latest and only filters and rejects invalid provider regexes", async () => {
  const on = await opened();
  const latestProvider = document.querySelector<HTMLInputElement>(
    "[data-latest-provider]",
  )!;
  assert.equal(
    latestProvider,
    on.screen.getByLabelText("Provider regex for latest filter (optional)"),
  );
  await on.user.type(latestProvider, "^(?!llama\\.cpp$).*");
  await choose(on, "only");
  const onlyInput =
    document.querySelector<HTMLInputElement>("[data-only-input]")!;
  await on.user.type(onlyInput, "fable|opus");
  await on.user.type(addProvider()!, "^anthropic$");
  await on.user.click(button("[data-add-filter]"));
  const onlyEntry = document.querySelector<HTMLElement>(
    '[data-filter-index="1"]',
  )!;
  const pattern = within(onlyEntry).getByLabelText(
    "Model regex",
  ) as HTMLInputElement;
  assert.equal(pattern.value, "fable|opus");
  assert.equal(pattern.readOnly, true);
  assert.equal(kindSelect().value, "");
  await on.user.click(button("[data-save-filters]"));
  await waitFor(() => assert.equal(writes().length, 1));
  assert.deepEqual(saved(), {
    filters: [
      { kind: "latest", enabled: true, provider: "^(?!llama\\.cpp$).*" },
      {
        kind: "only",
        enabled: true,
        provider: "^anthropic$",
        pattern: "fable|opus",
      },
    ],
  });

  await on.user.clear(latestProvider);
  await on.user.type(latestProvider, "[[");
  await on.user.click(button("[data-save-filters]"));
  await on.screen.findByText("Enter a valid provider regular expression.");
  assert.equal(writes().length, 1);
  assert.deepEqual(on.errors, []);
});

it("adds and saves a provider-scoped recent filter and validates its month window", async () => {
  const on = await opened();
  await choose(on, "recent");
  const months = document.querySelector<HTMLInputElement>(
    "[data-recent-months]",
  )!;
  await on.user.clear(months);
  await on.user.type(months, "0");
  await on.user.click(button("[data-add-filter]"));
  await on.screen.findByText("Months must be a whole number from 1 to 120.");
  assert.equal(document.querySelector("[data-filter-index]"), null);

  await on.user.clear(months);
  await on.user.type(months, "6");
  await on.user.selectOptions(
    document.querySelector<HTMLSelectElement>("[data-recent-basis]")!,
    "updated",
  );
  await on.user.type(addProvider()!, "^anthropic$");
  await on.user.click(button("[data-add-filter]"));
  await on.screen.findByText(/6 months/);
  assert.equal(kindSelect().value, "");
  await on.user.click(button("[data-save-filters]"));
  await waitFor(() => assert.equal(writes().length, 1));
  assert.deepEqual(saved(), {
    filters: [
      { kind: "latest", enabled: true },
      {
        kind: "recent",
        enabled: true,
        provider: "^anthropic$",
        months: 6,
        basis: "updated",
      },
    ],
  });
  assert.deepEqual(on.errors, []);
});

it("follows an outside shared Settings update while the draft is clean", async () => {
  const on = await opened();
  stored!.set([{ kind: "exclude", enabled: true, pattern: "^Outside \\d+$" }]);
  await on.screen.findByText("Hide matching model IDs or names.");
  await waitFor(() => assert.equal(modelRegex(0)?.value, "^Outside \\d+$"));
  assert.equal(input(), null);
  assert.equal(writes().length, 0);
  assert.deepEqual(on.errors, []);
});

it("shows fields for the chosen type and resets the add form after submit", async () => {
  const on = await opened();
  assert.equal(kindSelect().value, "");
  assert.equal(
    document.querySelector("[data-add-filter-title]")?.tagName,
    "H3",
  );
  assert.equal(input(), null);
  assert.equal(document.querySelector("[data-only-input]"), null);
  assert.equal(document.querySelector("[data-recent-months]"), null);
  assert.equal(addProvider(), null);
  assert.equal(button("[data-add-filter]").disabled, true);

  await choose(on, "exclude");
  assert.ok(input());
  assert.ok(addProvider());
  assert.equal(document.querySelector("[data-recent-months]"), null);
  assert.equal(button("[data-add-filter]").disabled, false);
  await on.user.type(addProvider()!, "[[");
  await on.user.click(button("[data-add-filter]"));
  await on.screen.findByText("Enter a valid provider regular expression.");
  assert.equal(document.querySelector("[data-filter-index]"), null);

  await on.user.clear(addProvider()!);
  await on.user.type(addProvider()!, "^mistral$");
  await on.user.type(input()!, "opus");
  await on.user.click(button("[data-add-filter]"));
  await on.screen.findByText("Hide matching model IDs or names.");
  assert.equal(kindSelect().value, "");
  assert.equal(input(), null);
  assert.equal(addProvider(), null);
  assert.equal(document.querySelectorAll("[data-filter-index]").length, 1);
  assert.deepEqual(on.errors, []);
});

it("names filter types and places rules only between complete filters", async () => {
  const on = await opened();
  await choose(on, "only");
  await on.user.type(
    document.querySelector<HTMLInputElement>("[data-only-input]")!,
    "opus",
  );
  await on.user.click(button("[data-add-filter]"));
  await on.screen.findByText("Show only matching model IDs or names.");
  assert.equal(kindSelect().value, "");
  await choose(on, "exclude");
  await on.user.type(input()!, "healthcare");
  await on.user.click(button("[data-add-filter]"));
  await on.screen.findByText("Hide matching model IDs or names.");
  assert.equal(kindSelect().value, "");
  await choose(on, "recent");
  await on.user.click(button("[data-add-filter]"));
  await on.screen.findByText(/6 months/);
  assert.equal(kindSelect().value, "");

  const latest = document.querySelector<HTMLElement>("[data-latest-filter]")!;
  assert.equal(within(latest).getByText("Latest versions only").tagName, "H3");
  assert.equal(latest.querySelector("ul, hr, [role='separator']"), null);

  const entries = [
    ...document.querySelectorAll<HTMLElement>("[data-filter-index]"),
  ];
  assert.equal(entries.length, 3);
  within(entries[0]!).getByText("Only filter");
  within(entries[1]!).getByText("Exclusion filter");
  within(entries[2]!).getByText("Recent models");
  for (const entry of entries) {
    assert.ok(entry.querySelector("[data-filter-header]"));
    assert.equal(
      entry.querySelector("[data-filter-type-heading]")?.tagName,
      "H3",
    );
    assert.equal(entry.querySelector("ul, hr, [role='separator']"), null);
  }

  const separators = [
    ...document.querySelectorAll<HTMLElement>("[data-filter-separator]"),
  ];
  assert.equal(separators.length, entries.length);
  assert.equal(separators[0]!.previousElementSibling, latest);
  for (const [index, separator] of separators.entries()) {
    assert.equal(separator.nextElementSibling, entries[index]);
    if (index > 0) {
      assert.equal(separator.previousElementSibling, entries[index - 1]);
    }
  }
  assert.deepEqual(on.errors, []);
});

it("is inert and writes nothing when Edit is not granted", async () => {
  const on = await opened(embedded, ["read"]);
  await on.screen.findByText(/Read-only here/);
  assert.equal(
    document.querySelector("[data-model-filters]")?.hasAttribute("inert"),
    true,
  );
  assert.equal(button("[data-save-filters]").disabled, true);
  assert.equal(writes().length, 0);
  assert.deepEqual(on.errors, []);
});

it("is inert for a read-only ThingPart embedding", async () => {
  const on = await opened(
    <ThingPart part="Settings" readOnly thing={settings} workspace={pi} />,
  );
  await on.screen.findByText(/Read-only here/);
  assert.equal(
    document.querySelector("[data-model-filters]")?.hasAttribute("inert"),
    true,
  );
  assert.equal(writes().length, 0);
  assert.deepEqual(on.errors, []);
});

it("is inert for a config-kept Settings row even with Edit granted", async () => {
  const on = await opened(embedded, ["read", "edit"], {
    keeper: ids.plugin("andornaut.model-filter"),
    layer: "pi",
    file: "pi.json",
  });
  await on.screen.findByText(/Read-only here/);
  assert.equal(
    document.querySelector("[data-model-filters]")?.hasAttribute("inert"),
    true,
  );
  assert.equal(writes().length, 0);
  assert.deepEqual(on.errors, []);
});
