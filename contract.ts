// The active installation-wide Settings kind and the legacy personal preference, retained only so its stored value can
// be exported during a separately approved migration. Filter meaning and validation stay shared by both declarations.

import {
  arr,
  bool,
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

/** Keep models inside a calendar-month window using a best-effort released or locally updated date. */
export const RecentFilter = obj({
  kind: lit("recent"),
  enabled: bool(),
  provider: ProviderScope,
  months: int({ min: 1, max: 120 }),
  basis: oneOf("released", "updated"),
});
export type RecentFilter = Static<typeof RecentFilter>;

/** One entry in the filter list. */
export const FilterSetting = union([
  LatestFilter,
  ExcludeFilter,
  OnlyFilter,
  RecentFilter,
]);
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
      provider: "^(?!(?:mistral|llama\\.cpp)$)",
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
      kind: "exclude",
      enabled: true,
      provider: "^openai$",
      pattern: "healthcare",
    },
    {
      kind: "recent",
      enabled: true,
      provider: "^(?!llama\\.cpp$)",
      months: 6,
      basis: "updated",
    },
  ],
};

/** The state members the active Settings form and ModelPicker read. */
export const MODEL_FILTERS_READ = ["filters"] as const;

/** One Pi-wide filter list at Pi root, discovered by kind rather than by a runtime thing id. */
export const ModelFiltersKind = modelFilterPlugin.thing("settings", {
  version: 1,
  state: { filters: FilterList },
  methods: {
    configure: method(FilterSettings, FilterSettings),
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
  input: FilterSettings,
  seed: { name: "Model filters", input: SEED_FILTERS },
});

/**
 * The inactive personal preference, still declared so a separately approved migration can export its stored value.
 * Neither the picker nor the active Settings form reads or writes it. Its stored rows are never deleted here.
 */
export const ModelFilters = modelFilterPlugin.preference("filters", {
  version: 1,
  schema: FilterSettings,
  default: DEFAULT_FILTERS,
});
