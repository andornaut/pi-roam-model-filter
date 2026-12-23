// The installation-wide form through public ThingPart and its kind-discovered Preferences wrapper: labeled
// model/provider fields, atomic writes, outside updates, and read-only behavior for missing Edit, embedding and kept rows.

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
import { ModelFiltersPreferences } from "../preferences.tsx";
import web from "../web.tsx";

const pi = ids.workspace("pi");
const settings = ids.thing("settings", ModelFiltersKind);
const embedded = <ThingPart part="Settings" thing={settings} workspace={pi} />;

let page: PageStandIns | undefined;
let stored: ReturnType<typeof standInValue<FilterSetting[]>> | undefined;
afterEach(async () => {
  await page?.close(context);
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
      builtIns: ["things", "transcript", "mentions", "preferences"],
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

it("rejects blank, invalid and duplicate regexes, then adds, trims and saves a valid pattern", async () => {
  const on = await opened();
  assert.equal(input(), on.screen.getByLabelText("Model regex (exclusion)"));
  await on.user.click(button("[data-add-exclusion]"));
  await on.screen.findByText("Model regex (exclusion) cannot be blank.");
  assert.equal(writes().length, 0);
  assert.equal(document.querySelector("[data-filter-index]"), null);

  await on.user.type(input()!, "[[");
  await on.user.click(button("[data-add-exclusion]"));
  await on.screen.findByText("Enter a valid JavaScript regular expression.");
  assert.equal(writes().length, 0);
  assert.equal(document.querySelector("[data-filter-index]"), null);

  await on.user.clear(input()!);
  await on.user.type(input()!, "  ^Mistral Large \\d+$  ");
  await on.user.click(button("[data-add-exclusion]"));
  await on.screen.findByText("Exclude matching models");
  assert.equal(modelRegex(1)?.value, "^Mistral Large \\d+$");
  assert.equal(input()?.value, "");
  await on.user.type(input()!, "^Mistral Large \\d+$");
  await on.user.click(button("[data-add-exclusion]"));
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
  await on.user.click(on.screen.getByText("Latest versions only"));
  await on.user.click(button("[data-save-filters]"));
  await waitFor(() => assert.equal(writes().length, 1));
  assert.deepEqual(saved(), { filters: [{ kind: "latest", enabled: false }] });

  await on.user.type(input()!, "discard me");
  await on.user.click(button("[data-cancel-filters]"));
  await waitFor(() => assert.equal(input()?.value, ""));
  assert.equal(writes().length, 1);
  assert.equal(document.querySelector("[data-filter-index]"), null);

  await on.user.type(input()!, "remove me");
  await on.user.click(button("[data-add-exclusion]"));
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
  const onlyInput =
    document.querySelector<HTMLInputElement>("[data-only-input]")!;
  await on.user.type(onlyInput, "fable|opus");
  await on.user.click(button("[data-add-only]"));
  const onlyEntry = document.querySelector<HTMLElement>(
    '[data-filter-index="1"]',
  )!;
  const pattern = within(onlyEntry).getByLabelText(
    "Model regex",
  ) as HTMLInputElement;
  assert.equal(pattern.value, "fable|opus");
  assert.equal(pattern.readOnly, true);
  await on.user.type(
    within(onlyEntry).getByLabelText("Provider regex (optional)"),
    "^anthropic$",
  );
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
  const months = document.querySelector<HTMLInputElement>(
    "[data-recent-months]",
  )!;
  await on.user.clear(months);
  await on.user.type(months, "0");
  await on.user.click(button("[data-add-recent]"));
  await on.screen.findByText("Months must be a whole number from 1 to 120.");
  assert.equal(document.querySelector("[data-filter-index]"), null);

  await on.user.clear(months);
  await on.user.type(months, "6");
  await on.user.selectOptions(
    document.querySelector<HTMLSelectElement>("[data-recent-basis]")!,
    "updated",
  );
  await on.user.click(button("[data-add-recent]"));
  await on.screen.findByText(/6 months/);
  await on.user.type(
    document.querySelector<HTMLInputElement>('[data-provider-index="1"]')!,
    "^anthropic$",
  );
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
  await on.screen.findByText("Exclude matching models");
  await waitFor(() => assert.equal(modelRegex(0)?.value, "^Outside \\d+$"));
  assert.equal(input()?.value, "");
  assert.equal(writes().length, 0);
  assert.deepEqual(on.errors, []);
});

it("reuses the same registered form in the kind-discovered Preferences section", async () => {
  const on = await opened(<ModelFiltersPreferences />);
  await on.screen.findByText("Latest versions only");
  assert.equal(input(), on.screen.getByLabelText("Model regex (exclusion)"));
  assert.equal(writes().length, 0);
  assert.deepEqual(on.errors, []);
});

it("is inert and writes nothing when Edit is not granted", async () => {
  const on = await opened(embedded, ["read"]);
  await on.screen.findByText(/read-only here/);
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
  await on.screen.findByText(/read-only here/);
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
  await on.screen.findByText(/read-only here/);
  assert.equal(
    document.querySelector("[data-model-filters]")?.hasAttribute("inert"),
    true,
  );
  assert.equal(writes().length, 0);
  assert.deepEqual(on.errors, []);
});
