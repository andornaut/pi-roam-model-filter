// The active installation-wide Settings kind and the inactive legacy personal preference. Versioned declarations keep
// older holders and stored rows compatible; filter meaning and validation stay shared by both declarations.

import {
  arr,
  bool,
  checkValue,
  editor,
  int,
  lit,
  method,
  obj,
  oneOf,
  opt,
  type Static,
  str,
  union,
  viewer,
} from "@earendil-works/pi-roam/v1";

import { messages } from "./messages.ts";
import { modelFilterPlugin } from "./plugin.ts";

/** A provider account/type regex. Blank means every provider; invalid stored patterns skip only their entry. */
const ProviderScope = opt(str({ min: 1, max: 500 }));

/** Hide superseded models using the pure latest-family policy, optionally only at matching providers. */
export const LatestFilter = obj({
  kind: lit("latest"),
  enabled: bool(),
  provider: ProviderScope,
});
export type LatestFilter = Static<typeof LatestFilter>;

/** Hide a model when `pattern` matches its id or display name, optionally only at matching providers. */
export const ExcludeFilter = obj({
  kind: lit("exclude"),
  enabled: bool(),
  provider: ProviderScope,
  pattern: str({ min: 1, max: 500 }),
});
export type ExcludeFilter = Static<typeof ExcludeFilter>;

/** Keep a model only when `pattern` matches its id or display name, optionally only at matching providers. */
export const OnlyFilter = obj({
  kind: lit("only"),
  enabled: bool(),
  provider: ProviderScope,
  pattern: str({ min: 1, max: 500 }),
});
export type OnlyFilter = Static<typeof OnlyFilter>;

/** Version 1's Recent schema, retained only to evolve and migrate old stores; active declarations never use it. */
const RecentFilterV1 = obj({
  kind: lit("recent"),
  enabled: bool(),
  provider: ProviderScope,
  months: int({ min: 1, max: 120 }),
  basis: oneOf("released", "updated"),
});

/** Version 1's complete list, retained only for old holders and migration tests. */
const FilterListV1 = arr(
  union([LatestFilter, ExcludeFilter, OnlyFilter, RecentFilterV1]),
  { max: 100 },
);
export const FilterSettingsV1 = obj({ filters: FilterListV1 });
export type FilterSettingsV1 = Static<typeof FilterSettingsV1>;

/** One entry in the active filter list. */
export const FilterSetting = union([LatestFilter, ExcludeFilter, OnlyFilter]);
export type FilterSetting = Static<typeof FilterSetting>;

/** The ordered filter entries, shared by the legacy preference and the active Settings thing. */
export const FilterList = arr(FilterSetting, { max: 100 });

/** The complete list, written atomically so concurrent fields cannot overwrite one another. */
export const FilterSettings = obj({ filters: FilterList });
export type FilterSettings = Static<typeof FilterSettings>;

/** The legacy preference's original default, retained for reading old values and for isolated tests. */
export const DEFAULT_FILTERS: FilterSettings = {
  filters: [{ kind: "latest", enabled: true }],
};

/** Andornaut's documented current filters, used only to seed the first installation-wide Settings thing. */
export const SEED_FILTERS: FilterSettings = {
  filters: [
    {
      kind: "latest",
      enabled: true,
      provider: "^(?!llama\\.cpp$)",
    },
    {
      kind: "only",
      enabled: true,
      provider: "^(?!(?:mistral|mistral vibe|llama\\.cpp)$)",
      pattern:
        "(?:^|[^a-z])(?:fable|opus|sonnet|haiku|astra|sol|terra|luna)(?:$|[^a-z])",
    },
    {
      kind: "only",
      enabled: true,
      provider: "^mistral$",
      pattern: "^mistral[- ]5\\b",
    },
    {
      kind: "only",
      enabled: true,
      provider: "^mistral vibe$",
      pattern: "^(?:mistral[- ]5\\b|deepseek|zai-glm)",
    },
    {
      kind: "exclude",
      enabled: true,
      provider: "^openai$",
      pattern: "healthcare",
    },
  ],
};

/** Version 1's seed, retained only for old pending makes and migration tests. */
export const SEED_FILTERS_V1: FilterSettingsV1 = {
  filters: [
    ...SEED_FILTERS.filters,
    {
      kind: "recent",
      enabled: true,
      provider: "^(?!llama\\.cpp$)",
      months: 6,
      basis: "updated",
    },
  ],
};

/** Pure v1→v2 migration: drop Recent entries, preserve every supported entry, and fail safely on malformed data. */
export function migrateFilterSettings(
  old: unknown,
  from: number,
): FilterSettings {
  if (from !== 1) {
    throw new RangeError(`Unsupported filter schema version ${from}`);
  }
  if (
    typeof old !== "object" ||
    old === null ||
    !("filters" in old) ||
    !Array.isArray(old.filters)
  ) {
    return DEFAULT_FILTERS;
  }
  const candidate: unknown = {
    filters: old.filters.filter(
      (entry) =>
        !(
          typeof entry === "object" &&
          entry !== null &&
          "kind" in entry &&
          entry.kind === "recent"
        ),
    ),
  };
  return checkValue(FilterSettings, candidate) === undefined
    ? (candidate as FilterSettings)
    : DEFAULT_FILTERS;
}

/** The state members the active Settings form and ModelPicker read. */
export const MODEL_FILTERS_READ = ["filters"] as const;

/** Version 1's kind, retained only so version 2 can evolve it and older holders can be mapped. */
export const ModelFiltersKindV1 = modelFilterPlugin.thing("settings", {
  version: 1,
  state: { filters: FilterListV1 },
  methods: {
    configure: method(FilterSettingsV1, FilterSettingsV1),
  },
  ticks: {
    read: {
      label: messages.message("tickRead"),
      gives: ["filters"],
      atLeast: viewer,
    },
    edit: {
      label: messages.message("tickEdit"),
      for: "people",
      gives: ["read", "configure"],
      atLeast: editor,
    },
  },
  input: FilterSettingsV1,
  seed: { name: "Model filters", input: SEED_FILTERS_V1 },
});

/** One Pi-wide filter list at Pi root, discovered by kind rather than by a runtime thing id. */
export const ModelFiltersKind = ModelFiltersKindV1.evolve(
  (e) =>
    e
      .state("filters", FilterList)
      .method("configure", FilterSettings, FilterSettings),
  {
    input: FilterSettings,
    seed: { name: "Model filters", input: SEED_FILTERS },
  },
);

/** Version 1's inactive preference, retained only for old-store migration tests. */
export const ModelFiltersV1 = modelFilterPlugin.preference("filters", {
  version: 1,
  schema: FilterSettingsV1,
  default: DEFAULT_FILTERS,
});

/**
 * The inactive personal preference at version 2. Neither the picker nor the active Settings form reads or writes it;
 * its stored rows are never deleted here, and version 1 values migrate without their Recent entries.
 */
export const ModelFilters = modelFilterPlugin.preference("filters", {
  version: 2,
  schema: FilterSettings,
  default: DEFAULT_FILTERS,
  migrate: migrateFilterSettings,
});
