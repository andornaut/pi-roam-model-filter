// The personal model-filter preference: a typed list of independent, optionally provider-scoped filters. Every enabled
// entry must include a model for it to stay in a selection list; entries compose with filters added later.

import {
  arr,
  bool,
  int,
  lit,
  obj,
  oneOf,
  opt,
  type Static,
  str,
  union,
} from "@earendil-works/pi-roam/v1";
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

/** One entry in the person's filter list. */
export const FilterSetting = union([
  LatestFilter,
  ExcludeFilter,
  OnlyFilter,
  RecentFilter,
]);
export type FilterSetting = Static<typeof FilterSetting>;

/** The complete list, written atomically so concurrent fields cannot overwrite one another. */
export const FilterSettings = obj({
  filters: arr(FilterSetting, { max: 100 }),
});
export type FilterSettings = Static<typeof FilterSettings>;

/** The initial list: latest-family filtering on at every provider, no exclusion or only entries. */
export const DEFAULT_FILTERS: FilterSettings = {
  filters: [{ kind: "latest", enabled: true }],
};

/** The signed-in person's model-selection filters, followed live by the plugin's web facet. */
export const ModelFilters = modelFilterPlugin.preference("filters", {
  version: 1,
  schema: FilterSettings,
  default: DEFAULT_FILTERS,
});
