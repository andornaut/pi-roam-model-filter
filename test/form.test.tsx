// The Model filters form on page stand-ins: labeled model/provider regex fields and a latest switch. Blank, invalid and
// duplicate patterns are rejected, valid patterns are added and saved atomically, and toggle, remove, cancel and outside
// updates work.

import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import {
  BACKGROUND_CONTEXT as context,
  defineFacet,
  Translations,
} from "@earendil-works/pi-roam/v1";
import { MyPreferences } from "@earendil-works/pi-roam/v1/preferences";
import {
  type PageStandIns,
  pageStandIns,
} from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor, within } from "@testing-library/dom";
import {
  DEFAULT_FILTERS,
  type FilterSettings,
  ModelFilters,
} from "../contract.ts";
import { ModelFilterForm } from "../form.tsx";
import { messages } from "../messages.ts";

/** The plugin's texts without loading its registry facet. */
const texts = defineFacet((_host, self) =>
  self.contribute(Translations, messages.translations),
);

let page: PageStandIns | undefined;
beforeEach(async () => {
  page = await pageStandIns(
    {
      builtIns: ["things", "transcript", "mentions", "preferences"],
      preferences: [[ModelFilters, DEFAULT_FILTERS]],
      facets: [{ name: "test-model-filter-texts", facet: texts }],
    },
    context,
  );
  page.render(
    <ModelFilterForm label="Model filters" description="Choose models" />,
  );
  await page.screen.findByText("Latest versions only");
});
afterEach(() => page?.close(context));

const button = (selector: string) =>
  document.querySelector<HTMLButtonElement>(selector)!;
const input = () =>
  document.querySelector<HTMLInputElement>("[data-exclusion-input]");
const writes = () =>
  (page?.log.calls ?? []).filter(
    ({ contract, method }) =>
      contract === MyPreferences.name && method === "set",
  );
const saved = (): FilterSettings => {
  const call = writes().at(-1);
  return call === undefined
    ? DEFAULT_FILTERS
    : (call.args as { readonly value: FilterSettings }).value;
};

it("rejects blank, invalid and duplicate regexes, then adds, trims and saves a valid pattern", async () => {
  assert.equal(input(), page!.screen.getByLabelText("Model regex (exclusion)"));
  await page!.user.click(button("[data-add-exclusion]"));
  await page!.screen.findByText("Model regex (exclusion) cannot be blank.");
  assert.equal(writes().length, 0);
  assert.equal(document.querySelector("[data-filter-index]"), null);

  await page!.user.type(input()!, "[[");
  await page!.user.click(button("[data-add-exclusion]"));
  await page!.screen.findByText("Enter a valid JavaScript regular expression.");
  assert.equal(writes().length, 0);
  assert.equal(document.querySelector("[data-filter-index]"), null);

  await page!.user.clear(input()!);
  await page!.user.type(input()!, "  ^Mistral Large \\d+$  ");
  await page!.user.click(button("[data-add-exclusion]"));
  await page!.screen.findByText("Exclude matching models");
  assert.equal(
    document.querySelector<HTMLInputElement>("[data-model-regex-index='1']")
      ?.value,
    "^Mistral Large \\d+$",
  );
  assert.equal(input()?.value, "");
  await page!.user.type(input()!, "^Mistral Large \\d+$");
  await page!.user.click(button("[data-add-exclusion]"));
  await page!.screen.findByText("That filter is already in the list.");
  assert.equal(writes().length, 0);

  await page!.user.click(button("[data-save-filters]"));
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
  assert.deepEqual(page!.errors, []);
});

it("saves the latest toggle and removals, and cancel clears the regex draft", async () => {
  await page!.user.click(page!.screen.getByText("Latest versions only"));
  await page!.user.click(button("[data-save-filters]"));
  await waitFor(() => assert.equal(writes().length, 1));
  assert.deepEqual(saved(), { filters: [{ kind: "latest", enabled: false }] });

  await page!.user.type(input()!, "discard me");
  await page!.user.click(button("[data-cancel-filters]"));
  await waitFor(() => assert.equal(input()?.value, ""));
  assert.equal(writes().length, 1);
  assert.equal(document.querySelector("[data-filter-index]"), null);

  await page!.user.type(input()!, "remove me");
  await page!.user.click(button("[data-add-exclusion]"));
  await page!.user.click(button("[data-save-filters]"));
  await waitFor(() => assert.equal(writes().length, 2));
  await page!.user.click(button('[data-remove-filter="1"]'));
  await page!.user.click(button("[data-save-filters]"));
  await waitFor(() => assert.equal(writes().length, 3));
  assert.deepEqual(saved(), { filters: [{ kind: "latest", enabled: false }] });
  assert.deepEqual(page!.errors, []);
});

it("labels and saves provider-scoped latest and only filters and rejects invalid provider regexes", async () => {
  const latestProvider = document.querySelector<HTMLInputElement>(
    "[data-latest-provider]",
  )!;
  assert.equal(
    latestProvider,
    page!.screen.getByLabelText("Provider regex for latest filter (optional)"),
  );
  await page!.user.type(latestProvider, "^(?!llama\\.cpp$).*");
  const onlyInput =
    document.querySelector<HTMLInputElement>("[data-only-input]")!;
  await page!.user.type(onlyInput, "fable|opus");
  await page!.user.click(button("[data-add-only]"));
  const onlyEntry = document.querySelector<HTMLElement>(
    '[data-filter-index="1"]',
  )!;
  const modelRegex = within(onlyEntry).getByLabelText(
    "Model regex",
  ) as HTMLInputElement;
  assert.equal(modelRegex.value, "fable|opus");
  assert.equal(modelRegex.readOnly, true);
  await page!.user.type(
    within(onlyEntry).getByLabelText("Provider regex (optional)"),
    "^anthropic$",
  );
  await page!.user.click(button("[data-save-filters]"));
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

  await page!.user.clear(latestProvider);
  await page!.user.type(latestProvider, "[[");
  await page!.user.click(button("[data-save-filters]"));
  await page!.screen.findByText("Enter a valid provider regular expression.");
  assert.equal(writes().length, 1);
  assert.deepEqual(page!.errors, []);
});

it("adds and saves a provider-scoped recent filter and validates its month window", async () => {
  const months = document.querySelector<HTMLInputElement>(
    "[data-recent-months]",
  )!;
  await page!.user.clear(months);
  await page!.user.type(months, "0");
  await page!.user.click(button("[data-add-recent]"));
  await page!.screen.findByText("Months must be a whole number from 1 to 120.");
  assert.equal(document.querySelector("[data-filter-index]"), null);

  await page!.user.clear(months);
  await page!.user.type(months, "6");
  await page!.user.selectOptions(
    document.querySelector<HTMLSelectElement>("[data-recent-basis]")!,
    "updated",
  );
  await page!.user.click(button("[data-add-recent]"));
  await page!.screen.findByText(/6 months/);
  await page!.user.type(
    document.querySelector<HTMLInputElement>('[data-provider-index="1"]')!,
    "^anthropic$",
  );
  await page!.user.click(button("[data-save-filters]"));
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
  assert.deepEqual(page!.errors, []);
});

it("follows an outside preference update while the draft is clean", async () => {
  page!.behavior.setPreference(ModelFilters, {
    filters: [{ kind: "exclude", enabled: true, pattern: "^Outside \\d+$" }],
  });
  await page!.screen.findByText("Exclude matching models");
  assert.equal(
    document.querySelector<HTMLInputElement>("[data-model-regex-index='0']")
      ?.value,
    "^Outside \\d+$",
  );
  assert.equal(input()?.value, "");
  assert.equal(writes().length, 0);
  assert.deepEqual(page!.errors, []);
});
