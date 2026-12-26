// Shared case-insensitive model and provider matching, plus the raw single-entry preview used by Settings.

import type {
  ModelInfo,
  ProviderRows,
} from "@earendil-works/pi-roam/v1/providers";

import type { ExcludeFilter, FilterSetting, OnlyFilter } from "./contract.ts";
import type { PolicyModel } from "./policy.ts";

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

/** Whether a compiled model regex matches a model id or display name. */
export function matchesRegex(model: PolicyModel, regex: RegExp): boolean {
  return regex.test(model.model) || regex.test(model.name);
}

/** Whether an exclusion pattern matches a model id or display name. Invalid patterns match nothing. */
export function matchesExclusion(model: PolicyModel, pattern: string): boolean {
  const regex = exclusionRegex(pattern);
  return regex !== undefined && matchesRegex(model, regex);
}

/** Whether an entry's optional provider regex applies to this account/type row. Blank scopes apply everywhere. */
export function providerApplies(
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

export type PreviewFilter = ExcludeFilter | OnlyFilter;

/** One raw catalog model matching one entry, with its complete provider row for account and type labels. */
export type ModelMatch = {
  readonly key: string;
  readonly info: ModelInfo;
  readonly provider: ProviderRows;
};

export type ModelMatchResult = {
  readonly kind:
    "blank" | "invalid-model" | "invalid-provider" | "disabled" | "ready";
  readonly matches: readonly ModelMatch[];
};

/** Match one current draft entry against the raw catalog, without composing other filters or changing the input. */
export function previewModelMatches(
  entry: PreviewFilter,
  catalog: readonly ProviderRows[],
): ModelMatchResult {
  if (entry.pattern.trim().length === 0) {
    return { kind: "blank", matches: [] };
  }
  const modelScope = exclusionRegex(entry.pattern);
  if (modelScope === undefined) {
    return { kind: "invalid-model", matches: [] };
  }
  const providerScoped =
    entry.provider !== undefined && entry.provider.trim().length > 0;
  const providerScope = providerScoped
    ? exclusionRegex(entry.provider!)
    : undefined;
  if (providerScoped && providerScope === undefined) {
    return { kind: "invalid-provider", matches: [] };
  }
  const matches: ModelMatch[] = [];
  for (const provider of catalog) {
    if (!providerApplies(entry, provider, providerScope)) {
      continue;
    }
    for (const info of provider.models) {
      if (matchesRegex(info, modelScope)) {
        matches.push({
          key: `${provider.provider}:${info.model}`,
          info,
          provider,
        });
      }
    }
  }
  return { kind: entry.enabled ? "ready" : "disabled", matches };
}

export type ModelMatchState = "applied" | "not-applied";

export type ModelMatchRow = {
  readonly match: ModelMatch;
  readonly state: ModelMatchState;
};

export type ModelMatchStateGroup = {
  readonly rows: readonly ModelMatchRow[];
  readonly state: ModelMatchState;
  readonly total: number;
};

export type ModelMatchProviderGroup = {
  readonly accountName: string;
  readonly provider: ProviderRows["provider"];
  readonly providerName: string;
  readonly states: readonly ModelMatchStateGroup[];
};

export type GroupedModelMatches = {
  readonly providers: readonly ModelMatchProviderGroup[];
  readonly total: number;
  readonly visible: number;
};

const MODEL_MATCH_STATE_ORDER: readonly ModelMatchState[] = [
  "applied",
  "not-applied",
];

type MutableProviderGroup = {
  accountName: string;
  provider: ProviderRows["provider"];
  providerName: string;
  states: Map<ModelMatchState, ModelMatchRow[]>;
};

function compareInsensitive(left: string, right: string): number {
  const foldedLeft = left.toLowerCase();
  const foldedRight = right.toLowerCase();
  if (foldedLeft < foldedRight) {
    return -1;
  }
  if (foldedLeft > foldedRight) {
    return 1;
  }
  return 0;
}

function compareExact(left: string, right: string): number {
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}

/** Classify raw rows by entry state, sort the group tree, then apply one global cap. */
export function groupModelMatches(
  matches: ModelMatchResult,
  cap?: number,
): GroupedModelMatches {
  const entryState: ModelMatchState =
    matches.kind === "ready" ? "applied" : "not-applied";
  const rows = matches.matches.map((match): ModelMatchRow => ({
    match,
    state: entryState,
  }));
  const providers = new Map<string, MutableProviderGroup>();
  for (const row of rows) {
    const { match } = row;
    const id = match.provider.provider;
    let provider = providers.get(id);
    if (provider === undefined) {
      provider = {
        accountName: match.provider.name,
        provider: id,
        providerName: match.provider.providerName,
        states: new Map(),
      };
      providers.set(id, provider);
    }
    const stateRows = provider.states.get(row.state) ?? [];
    stateRows.push(row);
    provider.states.set(row.state, stateRows);
  }

  const allProviders: ModelMatchProviderGroup[] = [];
  for (const provider of providers.values()) {
    const states: ModelMatchStateGroup[] = [];
    for (const state of MODEL_MATCH_STATE_ORDER) {
      const stateRows = provider.states.get(state);
      if (stateRows !== undefined) {
        stateRows.sort(
          (left, right) =>
            compareInsensitive(left.match.info.name, right.match.info.name) ||
            compareInsensitive(left.match.info.model, right.match.info.model) ||
            compareExact(left.match.info.name, right.match.info.name) ||
            compareExact(left.match.info.model, right.match.info.model) ||
            compareExact(left.match.key, right.match.key),
        );
        states.push({ rows: stateRows, state, total: stateRows.length });
      }
    }
    allProviders.push({
      accountName: provider.accountName,
      provider: provider.provider,
      providerName: provider.providerName,
      states,
    });
  }
  allProviders.sort(
    (left, right) =>
      compareInsensitive(left.providerName, right.providerName) ||
      compareInsensitive(left.accountName, right.accountName) ||
      compareInsensitive(left.provider, right.provider) ||
      compareExact(left.providerName, right.providerName) ||
      compareExact(left.accountName, right.accountName) ||
      compareExact(left.provider, right.provider),
  );
  const sortedRows = allProviders.flatMap((provider) =>
    provider.states.flatMap((stateGroup) => stateGroup.rows),
  );
  const visibleRows =
    cap === undefined
      ? sortedRows
      : sortedRows.slice(0, Math.max(0, Math.floor(cap)));
  const visibleRowSet = new Set(visibleRows);
  const visibleProviders = allProviders
    .map((provider) => {
      const states = provider.states
        .map((stateGroup) => ({
          rows: stateGroup.rows.filter((row) => visibleRowSet.has(row)),
          state: stateGroup.state,
          total: stateGroup.total,
        }))
        .filter((stateGroup) => stateGroup.rows.length > 0);
      return { ...provider, states };
    })
    .filter((provider) => provider.states.length > 0);
  return {
    providers: visibleProviders,
    total: rows.length,
    visible: visibleRows.length,
  };
}
