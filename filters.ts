// Turn the person's typed filter list into public-picker inclusion predicates. Every enabled entry must include a
// model for it to remain visible. Provider scopes limit where each entry applies; no core registry is involved.

import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import type {
  ModelInfo,
  ProviderRows,
} from "@earendil-works/pi-roam/v1/providers";

import type {
  FilterSetting,
  FilterSettings,
  RecentFilter,
} from "./contract.ts";
import { type ModelHistory, sharedModelHistory } from "./history.ts";
import { modelFilterPlugin } from "./plugin.ts";
import {
  type ExplicitDate,
  explicitDate,
  hiddenModelIds,
  monthNumber,
  type PolicyModel,
} from "./policy.ts";

/** The choice a predicate is evaluating. The public picker does not expose workspace or agent context. */
export type ModelChoiceFilterContext = {
  readonly choice: ModelChoice | null;
};

/** One selection-list predicate, composed in `order` and then preference order. */
export type ModelChoiceFilter = {
  readonly part: string;
  readonly order: number;
  readonly include: (
    model: ModelInfo,
    provider: ProviderRows,
    context: ModelChoiceFilterContext,
  ) => boolean;
};

/** Each raw provider row's latest-family hidden ids, recomputed only when its catalog array changes. */
const hiddenByCatalog = new WeakMap<
  readonly ModelInfo[],
  ReadonlySet<string>
>();

/** Whether the latest-family policy includes one model of the original, unfiltered provider row. */
function includeLatest(model: ModelInfo, provider: ProviderRows): boolean {
  let hidden = hiddenByCatalog.get(provider.models);
  if (hidden === undefined) {
    hidden = hiddenModelIds(provider.models);
    hiddenByCatalog.set(provider.models, hidden);
  }
  return !hidden.has(model.model);
}

/** Compile a filter's JavaScript regex source, case-insensitively. Blank or invalid patterns return none. */
export function exclusionRegex(pattern: string): RegExp | undefined {
  const source = pattern.trim();
  if (source.length === 0) {
    return undefined;
  }
  try {
    return new RegExp(source, "i");
  } catch {
    return undefined;
  }
}

/** Whether a compiled regex matches a model id or display name. */
function matchesRegex(model: PolicyModel, regex: RegExp): boolean {
  return regex.test(model.model) || regex.test(model.name);
}

/** Whether an exclusion pattern matches a model id or display name. Invalid patterns match nothing. */
export function matchesExclusion(model: PolicyModel, pattern: string): boolean {
  const regex = exclusionRegex(pattern);
  return regex !== undefined && matchesRegex(model, regex);
}

/** Whether an entry's optional provider regex applies to this account/type row. Blank scopes apply everywhere. */
function providerApplies(
  entry: FilterSetting,
  provider: ProviderRows,
  scope: RegExp | undefined,
): boolean {
  if (entry.provider === undefined || entry.provider.trim().length === 0) {
    return true;
  }
  return (
    scope !== undefined &&
    (scope.test(provider.name) || scope.test(provider.providerName))
  );
}

/** Injectable clock/history for tests; the web facet uses the current time and device-local shared history. */
export type FilterRuntime = {
  readonly now?: () => Date;
  readonly history?: ModelHistory;
};

/** Full dates in either text field win over the more ambiguous short YYMM id suffix. */
function releasedDate(model: PolicyModel): ExplicitDate | undefined {
  return (
    explicitDate(model.model) ??
    explicitDate(model.name) ??
    explicitDate(model.model, true)
  );
}

/** Best-effort calendar-month inclusion. Unknown dates and an invalid clock fail open. */
function includeRecent(
  model: ModelInfo,
  provider: ProviderRows,
  entry: RecentFilter,
  { history = sharedModelHistory(), now = () => new Date() }: FilterRuntime,
): boolean {
  const at = now();
  if (!Number.isFinite(at.getTime())) {
    return true;
  }
  try {
    history.observe(provider, model, at);
  } catch {
    // History is only a best-effort cache; release-date fallback still works without it.
  }
  let updated: ExplicitDate | undefined;
  try {
    const timestamp = history.updatedAt(provider, model);
    if (timestamp !== undefined) {
      const date = new Date(timestamp);
      updated = { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
    }
  } catch {
    updated = undefined;
  }
  const date =
    entry.basis === "updated"
      ? (updated ?? releasedDate(model))
      : releasedDate(model);
  if (date === undefined) {
    return true;
  }
  const currentMonth = monthNumber({
    year: at.getUTCFullYear(),
    month: at.getUTCMonth() + 1,
  });
  return monthNumber(date) >= currentMonth - entry.months;
}

/** The enabled entries as core predicates, in list order, with unique registry names. */
export function filtersOf(
  settings: FilterSettings,
  runtime: FilterRuntime = {},
): readonly ModelChoiceFilter[] {
  const filters: ModelChoiceFilter[] = [];
  for (const [index, entry] of settings.filters.entries()) {
    if (!entry.enabled) {
      continue;
    }
    const scoped =
      entry.provider !== undefined && entry.provider.trim().length > 0;
    const providerScope = scoped ? exclusionRegex(entry.provider!) : undefined;
    // A malformed stored provider pattern skips only its entry, never the whole page or catalog.
    if (scoped && providerScope === undefined) {
      continue;
    }
    const part = modelFilterPlugin.id(`${entry.kind}-${index}`);
    // Recent entries observe definitions before another predicate can short-circuit the core's `every`. The
    // 100-entry schema keeps these index orders (0…99) separate from the other entries (100…199).
    const order = entry.kind === "recent" ? index : 100 + index;
    if (entry.kind === "recent") {
      filters.push({
        part,
        order,
        include: (model, provider) =>
          !providerApplies(entry, provider, providerScope) ||
          includeRecent(model, provider, entry, runtime),
      });
      continue;
    }
    if (entry.kind === "latest") {
      filters.push({
        part,
        order,
        include: (model, provider) =>
          !providerApplies(entry, provider, providerScope) ||
          includeLatest(model, provider),
      });
      continue;
    }
    const regex = exclusionRegex(entry.pattern);
    // A malformed stored model pattern must not break the page or hide every model: skip just that entry.
    if (regex === undefined) {
      continue;
    }
    filters.push({
      part,
      order,
      include: (model, provider) => {
        if (!providerApplies(entry, provider, providerScope)) {
          return true;
        }
        return entry.kind === "exclude"
          ? !matchesRegex(model, regex)
          : matchesRegex(model, regex);
      },
    });
  }
  return filters;
}

/** Filter rows without changing provider/model order or the input. The current choice always stays when catalogued. */
export function filterModelRows(
  models: readonly ProviderRows[],
  filters: readonly ModelChoiceFilter[],
  choice: ModelChoice | null,
): readonly ProviderRows[] {
  if (filters.length === 0) {
    return models;
  }
  const context: ModelChoiceFilterContext = { choice };
  return models.map((provider) => ({
    ...provider,
    models: provider.models.filter(
      (model) =>
        (choice !== null &&
          choice.provider === provider.provider &&
          choice.model === model.model) ||
        filters.every((filter) => filter.include(model, provider, context)),
    ),
  }));
}
