// The public ModelPicker replacement on page stand-ins: filters are reactive, the current choice survives, and the
// original provider rows are never edited. Change model… and @mentions are intentionally outside this smaller scope.

import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import type { ModelInfo, ProviderId, ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import { type PageStandIns, pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { ModelPicker } from "@earendil-works/pi-roam/v1/web/providers";
import { waitFor } from "@testing-library/dom";
import { DEFAULT_FILTERS, ModelFilters } from "../contract.ts";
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
	return { provider: provider.provider, model: provider.models[index]!.model, thinking: "medium" };
}

function Probe({ value }: { readonly value: ModelChoice | null }) {
	return <ModelPicker models={[provider]} value={value} onChange={() => {}} />;
}

let page: PageStandIns | undefined;
afterEach(() => page?.close(context));

async function openPicker(value: ModelChoice | null): Promise<PageStandIns> {
	page = await pageStandIns(
		{
			builtIns: ["preferences"],
			preferences: [[ModelFilters, DEFAULT_FILTERS]],
			facets: [{ name: "andornaut.model-filter", facet: web }],
		},
		context,
	);
	page.render(<Probe value={value} />);
	await page.user.click(await page.screen.findByRole("combobox", { name: "Model" }));
	return page;
}

const optionIds = () =>
	[...document.querySelectorAll<HTMLElement>("[data-providers-model]")].map((element) =>
		element.getAttribute("data-providers-model"),
	);

it("filters the public picker and follows preference updates without editing the catalog", async () => {
	const standing = await openPicker(null);
	await waitFor(() => assert.deepEqual(optionIds(), ["mistral-large-latest", "other-model"]));

	standing.behavior.setPreference(ModelFilters, {
		filters: [{ kind: "exclude", enabled: true, pattern: "another" }],
	});
	await waitFor(() => assert.deepEqual(optionIds(), ["mistral-large-2512", "mistral-large-latest"]));
	assert.deepEqual(
		provider.models.map((each) => each.model),
		["mistral-large-2512", "mistral-large-latest", "other-model"],
	);
	assert.deepEqual(standing.errors, []);
});

it("always keeps the current choice even when a predicate rejects it", async () => {
	const standing = await openPicker(choice(0));
	await waitFor(() => assert.deepEqual(optionIds(), ["mistral-large-2512", "mistral-large-latest", "other-model"]));

	standing.behavior.setPreference(ModelFilters, {
		filters: [{ kind: "exclude", enabled: true, pattern: "large" }],
	});
	await waitFor(() => assert.deepEqual(optionIds(), ["mistral-large-2512", "other-model"]));
	assert.deepEqual(standing.errors, []);
});
