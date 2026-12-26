// The installation-wide form through public ThingPart: atomic draft commits, validation, pending-write protection,
// outside updates, grouped fields, and read-only behavior for missing Edit, embedding and kept rows.

import assert from "node:assert/strict";
import { afterEach, it } from "node:test";

import {
  BACKGROUND_CONTEXT as context,
  type KeptFrom,
} from "@earendil-works/pi-roam/v1";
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
  DEFAULT_FILTERS,
  type FilterSetting,
  type FilterSettings,
  ModelFiltersKind,
} from "../contract.ts";
import web from "../web.tsx";
import {
  catalogStandIns,
  type CatalogState,
} from "./provider-catalog-stand-ins.ts";

const pi = ids.workspace("pi");
const settings = ids.thing("settings", ModelFiltersKind);
const embedded = <ThingPart part="Settings" thing={settings} workspace={pi} />;

type FilterValue = ReturnType<typeof standInValue<FilterSetting[]>>;
type ConfigureOverride = (
  next: FilterSettings,
  value: FilterValue,
) => Promise<FilterSettings>;

let page: PageStandIns | undefined;
let stored: FilterValue | undefined;
afterEach(async () => {
  await page?.close(context);
  // eslint-disable-next-line require-atomic-updates -- tests are sequential; cleanup owns this page
  page = undefined;
  stored = undefined;
});

/** Open the registered Settings part with a live stand-in filter list and an optional write override. */
async function opened(
  node: ReactNode = embedded,
  ticks: readonly string[] = ["read", "edit"],
  kept: KeptFrom | null = null,
  override?: ConfigureOverride,
  catalog: CatalogState = { kind: "ready", rows: [] },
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
            if (override !== undefined) {
              return override(next, value);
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
  await page.screen.findByText("Latest versions only");
  return page;
}

const button = (selector: string) =>
  document.querySelector<HTMLButtonElement>(selector)!;
const switchControl = (selector: string) =>
  document.querySelector<HTMLElement>(selector)!;
const switchDisabled = (selector: string) =>
  switchControl(selector).hasAttribute("data-disabled");
const input = () =>
  document.querySelector<HTMLInputElement>("[data-exclusion-input]");
const onlyInput = () =>
  document.querySelector<HTMLInputElement>("[data-only-input]");
const latestProvider = () =>
  document.querySelector<HTMLInputElement>("[data-latest-provider]")!;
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
const providerRegex = (index: number) =>
  document.querySelector<HTMLInputElement>(`[data-provider-index='${index}']`);
const filterRows = () => [
  ...document.querySelectorAll<HTMLElement>("[data-filter-index]"),
];
const latestRows = () => [
  ...document.querySelectorAll<HTMLElement>("[data-latest-filter]"),
];
const kindSelect = () =>
  document.querySelector<HTMLSelectElement>("[data-add-filter-kind]")!;
const addProvider = () =>
  document.querySelector<HTMLInputElement>("[data-add-provider]");
const choose = async (on: PageStandIns, kind: "exclude" | "only") => {
  await on.user.selectOptions(kindSelect(), kind);
};
const addButton = () => button("[data-add-filter]");
const removeButton = (index: number) =>
  button(`[data-remove-filter='${index}']`);
const assertEnableAndRemove = (
  row: HTMLElement,
  lastField: HTMLElement,
  switchSelector: string,
  removeIndex?: number,
) => {
  const enableRow = row.querySelector<HTMLElement>("[data-filter-enable]");
  assert.ok(enableRow);
  const enableField = enableRow.parentElement;
  assert.ok(enableField);
  const enable = switchControl(switchSelector);
  assert.equal(enable.parentElement, enableRow);
  assert.equal(
    row.querySelector("[data-filter-header]")?.contains(enable),
    false,
  );
  assert.equal(
    lastField.compareDocumentPosition(enable) &
      Node.DOCUMENT_POSITION_FOLLOWING,
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
  const label = enableRow.querySelector("label");
  assert.ok(label);
  assert.equal(label.textContent, "Enabled");
  assert.equal(within(row).getByRole("switch", { name: "Enabled" }), enable);
  const descriptionId = enable.getAttribute("aria-describedby");
  assert.ok(descriptionId);
  const description = document.getElementById(descriptionId);
  assert.ok(description);
  assert.equal(
    description.textContent,
    "Disabled entries stay in the list but are not applied.",
  );
  assert.equal(enableRow.nextElementSibling, description);
  assert.equal(enableField.lastElementChild, description);
  if (removeIndex === undefined) {
    assert.equal(row.querySelector("[data-remove-filter]"), null);
    assert.equal(enableField.parentElement?.lastElementChild, enableField);
    return;
  }
  const remove = removeButton(removeIndex);
  const removeBlock = remove.parentElement;
  assert.ok(removeBlock);
  assert.equal(enableRow.contains(remove), false);
  assert.equal(removeBlock.parentElement, enableField.parentElement);
  assert.equal(enableField.parentElement?.lastElementChild, removeBlock);
  assert.equal(
    enableField.compareDocumentPosition(remove) &
      Node.DOCUMENT_POSITION_FOLLOWING,
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
};
const descriptionOf = (control: HTMLElement) => {
  const id = control.getAttribute("aria-describedby");
  assert.ok(id);
  return document.getElementById(id)?.textContent;
};
const assertNoSaveCancel = (on: PageStandIns) => {
  assert.equal(
    document.querySelector("[data-save-filters], [data-cancel-filters]"),
    null,
  );
  assert.equal(on.screen.queryByRole("button", { name: /save|cancel/i }), null);
};
const assertLocked = () => {
  assert.equal(latestProvider().readOnly, true);
  assert.equal(switchDisabled("[data-latest-enabled]"), true);
  assert.equal(removeButton(0).disabled, true);
  assert.equal(kindSelect().disabled, true);
  assert.equal(addButton().disabled, true);
};
const completed = async (count: number) => {
  await waitFor(() => assert.equal(writes().length, count));
  await waitFor(() =>
    assert.equal(switchDisabled("[data-latest-enabled]"), false),
  );
};

it("rejects blank, invalid, duplicate and provider-invalid Adds, then trims and writes one complete list", async () => {
  const on = await opened();
  assertNoSaveCancel(on);
  await choose(on, "exclude");
  assert.equal(writes().length, 0);
  await on.user.click(addButton());
  await on.screen.findByText("Model regex (exclusion) cannot be blank.");
  assert.equal(writes().length, 0);
  assert.equal(filterRows().length, 0);
  assert.equal(kindSelect().value, "exclude");

  await on.user.type(input()!, "[[");
  await on.user.click(addButton());
  await on.screen.findByText("Enter a valid JavaScript regular expression.");
  assert.equal(writes().length, 0);
  assert.equal(filterRows().length, 0);

  await on.user.clear(input()!);
  await on.user.type(input()!, "  ^Mistral Large \\d+$  ");
  await on.user.type(addProvider()!, "[[");
  await on.user.click(addButton());
  await on.screen.findByText("Enter a valid provider regular expression.");
  assert.equal(writes().length, 0);
  assert.equal(input()?.value, "  ^Mistral Large \\d+$  ");

  await on.user.clear(addProvider()!);
  await on.user.type(addProvider()!, "  ^mistral$  ");
  await on.user.click(addButton());
  await completed(1);
  assert.deepEqual(saved(), {
    filters: [
      { kind: "latest", enabled: true },
      {
        kind: "exclude",
        enabled: true,
        pattern: "^Mistral Large \\d+$",
        provider: "^mistral$",
      },
    ],
  });
  await waitFor(() => {
    assert.equal(modelRegex(1)?.value, "^Mistral Large \\d+$");
    assert.equal(input(), null);
    assert.equal(kindSelect().value, "");
  });

  await choose(on, "exclude");
  await on.user.type(input()!, "^Mistral Large \\d+$");
  await on.user.click(addButton());
  await on.screen.findByText("That filter is already in the list.");
  assert.equal(writes().length, 1);
  assert.equal(input()?.value, "^Mistral Large \\d+$");
  assert.equal(kindSelect().value, "exclude");
  assert.deepEqual(on.errors, []);
});

it("commits text on blur and keeps invalid existing drafts local until corrected", async () => {
  const on = await opened();
  const provider = latestProvider();
  await on.user.type(provider, "  ^mistral ");
  assert.equal(writes().length, 0);
  assert.equal(provider.value, "  ^mistral ");
  await on.user.type(provider, "vibe$  ");
  await on.user.tab();
  await completed(1);
  assert.deepEqual(saved(), {
    filters: [{ kind: "latest", enabled: true, provider: "^mistral vibe$" }],
  });

  await choose(on, "exclude");
  await on.user.type(input()!, "opus");
  await on.user.click(addButton());
  await completed(2);
  const pattern = modelRegex(1)!;
  await on.user.clear(pattern);
  await on.user.type(pattern, "[[");
  await on.user.tab();
  const invalidMessages = await on.screen.findAllByText(
    "Enter a valid JavaScript regular expression.",
  );
  assert.equal(invalidMessages.length, 2);
  assert.equal(writes().length, 2);
  assert.equal(pattern.value, "[");
  assert.equal(pattern.readOnly, false);

  await on.user.clear(pattern);
  await on.user.type(pattern, "  opus|sonnet  ");
  await on.user.tab();
  await completed(3);
  assert.deepEqual(saved(), {
    filters: [
      { kind: "latest", enabled: true, provider: "^mistral vibe$" },
      { kind: "exclude", enabled: true, pattern: "opus|sonnet" },
    ],
  });

  await on.user.clear(latestProvider());
  await on.user.type(latestProvider(), "[[");
  await on.user.tab();
  await on.screen.findByText("Enter a valid provider regular expression.");
  assert.equal(writes().length, 3);
  assert.equal(latestProvider().value, "[");
  assert.deepEqual(on.errors, []);
});

it("does not write an unchanged blur or duplicate an Enter commit on blur", async () => {
  const on = await opened();
  await on.user.click(latestProvider());
  await on.user.tab();
  assert.equal(writes().length, 0);

  await choose(on, "exclude");
  await on.user.type(input()!, "opus");
  await on.user.keyboard("{Enter}");
  await completed(1);
  assert.equal(writes().length, 1);
  await on.user.tab();
  assert.equal(writes().length, 1);
  assert.deepEqual(saved(), {
    filters: [
      { kind: "latest", enabled: true },
      { kind: "exclude", enabled: true, pattern: "opus" },
    ],
  });
  assert.deepEqual(on.errors, []);
});

it("commits switch changes and distinct Add and Remove actions immediately", async () => {
  const on = await opened();
  await on.user.click(switchControl("[data-latest-enabled]"));
  await completed(1);
  assert.deepEqual(saved(), { filters: [{ kind: "latest", enabled: false }] });

  await choose(on, "exclude");
  await on.user.type(input()!, "remove me");
  await on.user.click(addButton());
  await completed(2);
  assert.deepEqual(saved(), {
    filters: [
      { kind: "latest", enabled: false },
      { kind: "exclude", enabled: true, pattern: "remove me" },
    ],
  });
  assert.equal(filterRows().length, 1);

  await on.user.click(removeButton(1));
  await completed(3);
  assert.deepEqual(saved(), { filters: [{ kind: "latest", enabled: false }] });
  assert.equal(filterRows().length, 0);
  assert.deepEqual(on.errors, []);
});

it("uses one atomic complete list for blur, change, Add and Remove, including unblurred edits", async () => {
  const on = await opened();
  await on.user.type(latestProvider(), "  ^mistral$  ");
  await on.user.tab();
  await completed(1);
  assert.deepEqual(saved(), {
    filters: [{ kind: "latest", enabled: true, provider: "^mistral$" }],
  });

  await on.user.clear(latestProvider());
  await on.user.type(latestProvider(), "^other$");
  await on.user.click(switchControl("[data-latest-enabled]"));
  await completed(2);
  assert.deepEqual(saved(), {
    filters: [{ kind: "latest", enabled: false, provider: "^other$" }],
  });

  await choose(on, "exclude");
  await on.user.type(input()!, " opus ");
  await on.user.type(addProvider()!, " ^anthropic$ ");
  await on.user.clear(latestProvider());
  await on.user.type(latestProvider(), "^third$");
  await on.user.click(addButton());
  await completed(3);
  assert.deepEqual(saved(), {
    filters: [
      { kind: "latest", enabled: false, provider: "^third$" },
      {
        kind: "exclude",
        enabled: true,
        pattern: "opus",
        provider: "^anthropic$",
      },
    ],
  });

  await on.user.clear(latestProvider());
  await on.user.type(latestProvider(), "^fourth$");
  await on.user.click(removeButton(1));
  await completed(4);
  assert.deepEqual(saved(), {
    filters: [{ kind: "latest", enabled: false, provider: "^fourth$" }],
  });
  assert.equal(filterRows().length, 0);
  assert.deepEqual(on.errors, []);
});

it("blocks an Add when another part of the complete draft is invalid", async () => {
  const on = await opened();
  await choose(on, "exclude");
  await on.user.type(input()!, "opus");
  await on.user.clear(latestProvider());
  await on.user.type(latestProvider(), "[[");
  await on.user.click(addButton());
  await on.screen.findByText("Enter a valid provider regular expression.");
  assert.equal(writes().length, 0);
  assert.equal(filterRows().length, 0);
  assert.equal(input()?.value, "opus");

  await on.user.clear(latestProvider());
  await on.user.type(latestProvider(), "^mistral$");
  await on.user.click(addButton());
  await completed(1);
  assert.deepEqual(saved(), {
    filters: [
      { kind: "latest", enabled: true, provider: "^mistral$" },
      { kind: "exclude", enabled: true, pattern: "opus" },
    ],
  });
  assert.deepEqual(on.errors, []);
});

it("rejects duplicate latest entries on blur and discrete changes without hiding them", async () => {
  const on = await opened();
  stored!.set([
    { kind: "latest", enabled: true },
    { kind: "latest", enabled: false },
  ]);
  await waitFor(() => assert.equal(latestRows().length, 2));
  await on.user.type(latestProvider(), "^mistral$");
  await on.user.tab();
  await on.screen.findByText("That filter is already in the list.");
  assert.equal(writes().length, 0);
  assert.equal(latestRows().length, 2);

  const secondEnabled = latestRows()[1]!.querySelector<HTMLElement>(
    "[data-latest-enabled]",
  )!;
  await on.user.click(secondEnabled);
  assert.equal(writes().length, 0);
  assert.equal(latestRows().length, 2);
  assert.deepEqual(on.errors, []);
});

it("enforces the 100-entry limit in logic as well as the Add button state", async () => {
  const on = await opened();
  stored!.set(
    Array.from({ length: 100 }, (_, index) => ({
      kind: "exclude" as const,
      enabled: true,
      pattern: `^model-${index}$`,
    })),
  );
  await waitFor(() => assert.equal(filterRows().length, 100));
  await choose(on, "exclude");
  await on.user.type(input()!, "^new$");
  assert.equal(addButton().disabled, true);
  fireEvent.submit(document.querySelector("[data-add-filter-form]")!);
  await on.screen.findByText("The filter list cannot exceed 100 entries.");
  assert.equal(writes().length, 0);
  assert.equal(filterRows().length, 100);
  assert.deepEqual(on.errors, []);
});

it("does not append an Add draft on type selection or text blur", async () => {
  const on = await opened();
  await choose(on, "exclude");
  await on.user.type(input()!, "opus");
  await on.user.tab();
  assert.equal(writes().length, 0);
  assert.equal(filterRows().length, 0);
  assert.equal(input()?.value, "opus");
  await on.user.click(addButton());
  await completed(1);
  assert.equal(filterRows().length, 1);
  assert.deepEqual(on.errors, []);
});

it("follows an outside shared Settings update while the draft is clean", async () => {
  const on = await opened();
  stored!.set([{ kind: "exclude", enabled: true, pattern: "^Outside \\d+$" }]);
  await waitFor(() => assert.equal(modelRegex(0)?.value, "^Outside \\d+$"));
  assert.equal(input(), null);
  assert.equal(writes().length, 0);
  assert.deepEqual(on.errors, []);
});

it("keeps a dirty draft isolated from outside updates and writes that whole draft", async () => {
  const on = await opened();
  await on.user.type(latestProvider(), "^local$");
  stored!.set([{ kind: "exclude", enabled: true, pattern: "^outside$" }]);
  await on.user.tab();
  await completed(1);
  assert.deepEqual(saved(), {
    filters: [{ kind: "latest", enabled: true, provider: "^local$" }],
  });
  assert.deepEqual(on.errors, []);
});

it("groups Filters, filter entries and Add filters with accessible legends and descriptions", async () => {
  const on = await opened();
  await choose(on, "only");
  await on.user.type(onlyInput()!, "opus");
  await on.user.click(addButton());
  await completed(1);
  await choose(on, "exclude");
  await on.user.type(input()!, "healthcare");
  await on.user.click(addButton());
  await completed(2);

  const latest = document.querySelector<HTMLElement>("[data-latest-filter]")!;
  const filtersGroup = on.screen.getByRole("group", { name: "Filters" });
  assert.equal(filtersGroup, document.querySelector("[data-filters-section]"));
  assert.equal(filtersGroup.tagName, "FIELDSET");
  const filtersLegend = filtersGroup.getAttribute("aria-labelledby");
  assert.ok(filtersLegend);
  assert.equal(document.getElementById(filtersLegend)?.textContent, "Filters");
  const filtersHeading = document.querySelector("[data-filters-title]");
  assert.ok(filtersHeading);
  assert.equal(filtersHeading.tagName, "H3");
  const filtersIcon = document.querySelector("[data-filters-title-icon]");
  assert.ok(filtersIcon);
  assert.equal(filtersIcon.getAttribute("aria-hidden"), "true");
  assert.equal(filtersGroup.contains(latest), true);
  const latestGroup = on.screen.getByRole("group", {
    name: "Latest versions only",
  });
  assert.equal(latestGroup, latest);
  assert.equal(latestGroup.tagName, "FIELDSET");
  const latestLegend = latestGroup.getAttribute("aria-labelledby");
  assert.ok(latestLegend);
  assert.equal(
    document.getElementById(latestLegend)?.textContent,
    "Latest versions only",
  );
  const latestHeading = within(latest).getByText("Latest versions only");
  assert.equal(latestHeading.tagName, "H4");
  assert.notEqual(latestHeading.className, filtersHeading.className);
  assert.equal(latest.querySelector("ul, hr, [role='separator']"), null);
  assert.equal(
    descriptionOf(latestProvider()),
    "Matches provider account or type name, case-insensitively. Blank means all providers.",
  );
  assertEnableAndRemove(latest, latestProvider(), "[data-latest-enabled]", 0);

  const entries = filterRows();
  assert.equal(entries.length, 2);
  for (const [index, entry] of entries.entries()) {
    const name = index === 0 ? "Only filter" : "Exclusion filter";
    assert.equal(entry.tagName, "FIELDSET");
    assert.equal(on.screen.getByRole("group", { name }), entry);
    const legend = entry.getAttribute("aria-labelledby");
    assert.ok(legend);
    assert.equal(document.getElementById(legend)?.textContent, name);
    assert.ok(entry.querySelector("[data-filter-header]"));
    assert.equal(
      entry.querySelector("[data-filter-type-heading]")?.tagName,
      "H4",
    );
    const entryIndex = Number(entry.getAttribute("data-filter-index"));
    assertEnableAndRemove(
      entry,
      providerRegex(entryIndex)!,
      `[data-filter-enabled='${entryIndex}']`,
      entryIndex,
    );
    assert.equal(filtersGroup.contains(entry), true);
    assert.equal(entry.querySelector("ul, hr, [role='separator']"), null);
  }
  assert.equal(
    descriptionOf(modelRegex(1)!),
    "Matches model IDs or names, case-insensitively.",
  );
  assert.equal(
    descriptionOf(providerRegex(1)!),
    "Matches provider account or type name, case-insensitively. Blank means all providers.",
  );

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

  const addGroup = on.screen.getByRole("group", { name: "Add filters" });
  assert.equal(addGroup.tagName, "FIELDSET");
  const addSeparator = document.querySelector<HTMLElement>(
    "[data-add-filter-separator]",
  )!;
  assert.equal(addSeparator.previousElementSibling, filtersGroup);
  assert.equal(addSeparator.nextElementSibling, addGroup);
  const addLegend = addGroup.getAttribute("aria-labelledby");
  assert.ok(addLegend);
  assert.equal(document.getElementById(addLegend)?.textContent, "Add filters");
  const addHeading = document.querySelector("[data-add-filter-title]");
  assert.ok(addHeading);
  assert.equal(addHeading.tagName, "H3");
  assert.equal(addHeading.className, filtersHeading.className);
  const addIcon = document.querySelector("[data-add-filters-title-icon]");
  assert.ok(addIcon);
  assert.equal(addIcon.getAttribute("aria-hidden"), "true");
  assert.ok(
    within(addGroup).getByText(
      "Append an exclusion or only rule to the list above.",
    ),
  );
  assert.equal(
    descriptionOf(kindSelect()),
    "Choose the kind of rule to create.",
  );
  assertNoSaveCancel(on);
  assert.deepEqual(on.errors, []);
});

it("labels the latest enable switch and omits Remove without a latest entry", async () => {
  const on = await opened();
  stored!.set([{ kind: "exclude", enabled: true, pattern: "opus" }]);
  await waitFor(() => assert.equal(filterRows().length, 1));
  const latest = document.querySelector<HTMLElement>("[data-latest-filter]")!;
  assertEnableAndRemove(latest, latestProvider(), "[data-latest-enabled]");
  assert.equal(writes().length, 0);
  assert.deepEqual(on.errors, []);
});

it("is inert and writes nothing when Edit is not granted", async () => {
  const on = await opened(embedded, ["read"]);
  await on.screen.findByText(
    "Read-only here. Edit at the Pi-root Settings thing.",
  );
  assert.equal(
    document.querySelector("[data-model-filters]")?.hasAttribute("inert"),
    true,
  );
  assertLocked();
  assertNoSaveCancel(on);
  assert.equal(writes().length, 0);
  assert.deepEqual(on.errors, []);
});

it("is inert for a read-only ThingPart embedding", async () => {
  const on = await opened(
    <ThingPart part="Settings" readOnly thing={settings} workspace={pi} />,
  );
  await on.screen.findByText(
    "Read-only here. Edit at the Pi-root Settings thing.",
  );
  assert.equal(
    document.querySelector("[data-model-filters]")?.hasAttribute("inert"),
    true,
  );
  assertLocked();
  assertNoSaveCancel(on);
  assert.equal(writes().length, 0);
  assert.deepEqual(on.errors, []);
});

it("is inert for a config-kept Settings row even with Edit granted", async () => {
  const on = await opened(embedded, ["read", "edit"], {
    keeper: ids.plugin("andornaut.model-filter"),
    layer: "pi",
    file: "pi.json",
  });
  await on.screen.findByText(
    "Read-only here. These filters come from configuration; edit the configuration to change them.",
  );
  assert.equal(on.screen.queryByText(/Edit at the Pi-root/), null);
  assert.equal(
    document.querySelector("[data-model-filters]")?.hasAttribute("inert"),
    true,
  );
  assertLocked();
  assertNoSaveCancel(on);
  assert.equal(writes().length, 0);
  assert.deepEqual(on.errors, []);
});

it("locks controls during pending writes, blocks late edits and clears the unchanged sent draft", async () => {
  const gate = Promise.withResolvers<null>();
  const on = await opened(
    embedded,
    ["read", "edit"],
    null,
    async (next, value) => {
      await gate.promise;
      value.set(next.filters);
      return next;
    },
  );
  await on.user.type(latestProvider(), "^first$");
  await on.user.tab();
  await waitFor(() => assert.equal(writes().length, 1));
  await waitFor(() => assert.equal(latestProvider().readOnly, true));
  assertLocked();

  await on.user.type(latestProvider(), "^second$");
  await on.user.click(switchControl("[data-latest-enabled]"));
  await on.user.tab();
  assert.equal(writes().length, 1);
  assert.equal(latestProvider().value, "^first$");

  gate.resolve(null);
  await waitFor(() => assert.equal(latestProvider().readOnly, false));
  assert.equal(writes().length, 1);
  assert.equal(latestProvider().value, "^first$");
  assert.deepEqual(saved(), {
    filters: [{ kind: "latest", enabled: true, provider: "^first$" }],
  });
  assert.deepEqual(on.errors, []);
});

it("keeps a failed text draft for retry", async () => {
  let fail = true;
  const on = await opened(
    embedded,
    ["read", "edit"],
    null,
    async (next, value) => {
      if (fail) {
        fail = false;
        throw new Error("refused");
      }
      value.set(next.filters);
      return next;
    },
  );
  await on.user.type(latestProvider(), "^retry$");
  await on.user.tab();
  await on.screen.findByText("refused");
  await waitFor(() => assert.equal(latestProvider().readOnly, false));
  assert.equal(latestProvider().value, "^retry$");
  assert.equal(writes().length, 1);

  await on.user.click(latestProvider());
  await on.user.tab();
  await completed(2);
  assert.deepEqual(saved(), {
    filters: [{ kind: "latest", enabled: true, provider: "^retry$" }],
  });
  assert.deepEqual(on.errors, []);
});

it("does not optimistically Add or reset the Add form on failure, and retries the complete list", async () => {
  const gate = Promise.withResolvers<null>();
  let first = true;
  const on = await opened(
    embedded,
    ["read", "edit"],
    null,
    async (next, value) => {
      if (first) {
        first = false;
        await gate.promise;
        throw new Error("refused");
      }
      value.set(next.filters);
      return next;
    },
  );
  await choose(on, "exclude");
  await on.user.type(input()!, "opus");
  await on.user.click(addButton());
  await waitFor(() => assert.equal(writes().length, 1));
  await waitFor(() => assert.equal(input()?.readOnly, true));
  assert.equal(filterRows().length, 0);
  assert.equal(input()?.value, "opus");
  assert.equal(kindSelect().disabled, true);
  assert.equal(addButton().disabled, true);

  gate.resolve(null);
  await on.screen.findByText("refused");
  await waitFor(() => assert.equal(input()?.readOnly, false));
  assert.equal(filterRows().length, 0);
  assert.equal(input()?.value, "opus");
  assert.equal(kindSelect().value, "exclude");

  await on.user.click(addButton());
  await completed(2);
  await waitFor(() => assert.equal(filterRows().length, 1));
  assert.equal(input(), null);
  assert.equal(kindSelect().value, "");
  assert.deepEqual(saved(), {
    filters: [
      { kind: "latest", enabled: true },
      { kind: "exclude", enabled: true, pattern: "opus" },
    ],
  });
  assert.deepEqual(on.errors, []);
});

it("does not optimistically Remove on failure and retains the row for retry", async () => {
  const gate = Promise.withResolvers<null>();
  let first = true;
  const on = await opened(
    embedded,
    ["read", "edit"],
    null,
    async (next, value) => {
      if (first) {
        first = false;
        await gate.promise;
        throw new Error("refused");
      }
      value.set(next.filters);
      return next;
    },
  );
  stored!.set([
    { kind: "latest", enabled: true },
    { kind: "exclude", enabled: true, pattern: "opus" },
  ]);
  await waitFor(() => assert.equal(filterRows().length, 1));
  await on.user.click(removeButton(1));
  await waitFor(() => assert.equal(writes().length, 1));
  await waitFor(() => assert.equal(removeButton(1).disabled, true));
  assert.equal(filterRows().length, 1);

  gate.resolve(null);
  await on.screen.findByText("refused");
  await waitFor(() => assert.equal(removeButton(1).disabled, false));
  assert.equal(filterRows().length, 1);
  await on.user.click(removeButton(1));
  await completed(2);
  await waitFor(() => assert.equal(filterRows().length, 0));
  assert.deepEqual(saved(), { filters: [{ kind: "latest", enabled: true }] });
  assert.deepEqual(on.errors, []);
});
