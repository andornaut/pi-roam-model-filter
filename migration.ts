// Pure, reviewable export formatting for a separately approved migration or rollback. Nothing here reads a preference,
// holds a Settings thing, writes storage or registers a runtime migration.

import { checkValue, lit, obj, type Static } from "@earendil-works/pi-roam/v1";

import {
  FilterSettings,
  type FilterSettings as FilterSettingsValue,
} from "./contract.ts";

/** The reviewable JSON format shared by legacy-personal exports and shared-Settings rollback exports. */
export const FILTER_EXPORT_VERSION = 1;

const FilterExport = obj({
  version: lit(FILTER_EXPORT_VERSION),
  value: FilterSettings,
});
export type FilterExport = Static<typeof FilterExport>;

/** Serialize one complete filter list without reading or changing its source. */
export function exportFilters(value: FilterSettingsValue): string {
  const exported: FilterExport = { version: FILTER_EXPORT_VERSION, value };
  return JSON.stringify(exported, null, 2);
}

/** Parse and validate an export before any approved seed or rollback uses it. */
export function readFiltersExport(text: string): FilterSettingsValue {
  let decoded: unknown;
  try {
    decoded = JSON.parse(text);
  } catch {
    throw new Error("Model filter export is not valid JSON.");
  }
  if (checkValue(FilterExport, decoded) !== undefined) {
    throw new Error(
      "Model filter export has an unsupported version or invalid filters.",
    );
  }
  return (decoded as FilterExport).value;
}
