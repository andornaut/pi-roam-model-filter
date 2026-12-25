import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import type {
  ModelInfo,
  ProviderRows,
} from "@earendil-works/pi-roam/v1/providers";

export type ChoiceItem = {
  readonly key: string;
  readonly provider: ProviderRows["provider"];
  readonly providerName: string;
  readonly info: ModelInfo;
};

export function flatItems(
  models: readonly ProviderRows[] | undefined,
): ChoiceItem[] {
  if (models === undefined) {
    return [];
  }
  return models
    .flatMap((provider) =>
      provider.models.map((info) => ({
        key: `${provider.provider}:${info.model}`,
        provider: provider.provider,
        providerName: provider.name,
        info,
      })),
    )
    .sort(compareItems);
}

/** Case-insensitive provider name, then id. Stable sorting keeps catalog model order within each provider. */
function compareItems(left: ChoiceItem, right: ChoiceItem): number {
  return (
    compareText(left.providerName, right.providerName) ||
    compareText(left.provider, right.provider)
  );
}

function compareText(left: string, right: string): number {
  const a = left.toLowerCase();
  const b = right.toLowerCase();
  return a < b ? -1 : a > b ? 1 : 0;
}

export function groups(items: readonly ChoiceItem[]): [string, ChoiceItem[]][] {
  const grouped = new Map<string, ChoiceItem[]>();
  for (const item of items) {
    const group = grouped.get(item.provider) ?? [];
    group.push(item);
    grouped.set(item.provider, group);
  }
  return [...grouped.entries()];
}

export function findItem(
  models: readonly ProviderRows[] | undefined,
  value: ModelChoice | null,
): ChoiceItem | undefined {
  if (value === null) {
    return undefined;
  }
  return flatItems(models).find(
    (item) =>
      item.provider === value.provider && item.info.model === value.model,
  );
}

export function modelLabel(
  current: ChoiceItem | undefined,
  value: ModelChoice | null,
  picking: boolean,
): string {
  if (value === null) {
    return picking ? "Choose a model" : "No model chosen";
  }
  return current === undefined
    ? `${value.model} (${value.provider})`
    : `${current.info.name} (${current.providerName})`;
}
