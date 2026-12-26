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
