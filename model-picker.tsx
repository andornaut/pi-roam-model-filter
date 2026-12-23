// Public-Pi-Roam ModelPicker replacement. Only this picker is filtered; Change model… and @mentions keep their
// built-in, unfiltered behavior. Filtering preserves row order and the current choice without changing the catalog.

import {
  Button,
  Dropdown,
  SearchableDropdown,
  Stack,
  Text,
} from "@earendil-works/elanor-react";
import {
  type ModelChoice,
  THINKING_LEVELS,
} from "@earendil-works/pi-roam/v1/harness";
import {
  type ModelInfo,
  ModelProvider,
  type ProviderRows,
} from "@earendil-works/pi-roam/v1/providers";
import { AddThing, CheckIcon, ValueRow } from "@earendil-works/pi-roam/v1/web";
import type {
  ModelPickerHandle,
  ModelPickerProps,
  ModelPickerVariant,
} from "@earendil-works/pi-roam/v1/web/providers";
import { type Ref, useImperativeHandle, useMemo, useState } from "react";

import { filterModelRows, filtersOf } from "./filters.ts";
import { useModelFiltersThing } from "./shared.ts";

type ChoiceItem = {
  readonly key: string;
  readonly provider: ProviderRows["provider"];
  readonly providerName: string;
  readonly info: ModelInfo;
};

type ThinkingLevel = ModelChoice["thinking"];

/** Reactive installation-Settings filtering for the public picker props; unavailable Settings fail open. */
export function useFilteredModels(
  models: readonly ProviderRows[] | undefined,
  choice: ModelChoice | null,
): readonly ProviderRows[] | undefined {
  const { hold, thing } = useModelFiltersThing();
  const stored =
    hold.kind === "ready" && thing !== undefined
      ? hold.held.data.filters
      : undefined;
  const filters = useMemo(
    () => (stored === undefined ? undefined : filtersOf({ filters: stored })),
    [stored],
  );
  return useMemo(
    () =>
      models === undefined || filters === undefined
        ? models
        : filterModelRows(models, filters, choice),
    [models, filters, choice],
  );
}

/** The public token's replacement, contributed with `replaces: true` by the plugin web facet. */
export function ModelPickerReplacement({
  addProvidersAt,
  models: storedModels,
  onChange,
  onNone,
  ref,
  returnFocus,
  value,
  variant,
}: ModelPickerProps) {
  const models = useFilteredModels(storedModels, value);
  const current = findItem(models, value);
  const thinking = value !== null && (current?.info.reasoning ?? true);

  if (onChange === undefined) {
    const label = modelLabel(models, value, false);
    if (variant === "rows") {
      return (
        <>
          <ValueRow label="Model" value={label} />
          {thinking && value !== null ? (
            <ValueRow label="Thinking" value={value.thinking} />
          ) : null}
        </>
      );
    }
    return (
      <Stack direction="row" gap="xSmall" wrap="wrap">
        <Text>{label}</Text>
        {thinking && value !== null ? <Text>{value.thinking}</Text> : null}
      </Stack>
    );
  }

  const picker = (
    <ModelSelect
      addProvidersAt={addProvidersAt}
      models={models}
      onChange={onChange}
      onNone={onNone}
      ref={ref}
      returnFocus={returnFocus}
      value={value}
      variant={variant}
    />
  );
  const level =
    thinking && value !== null ? (
      <ThinkingSelect
        onChange={onChange}
        returnFocus={returnFocus}
        value={value}
        variant={variant}
      />
    ) : null;

  if (variant === "rows") {
    return (
      <>
        <ValueRow label="Model" control={picker} />
        {level === null ? null : <ValueRow label="Thinking" control={level} />}
      </>
    );
  }
  return (
    <Stack direction="row" gap="xSmall" wrap="wrap" data-model-filter-picker="">
      {picker}
      {level}
    </Stack>
  );
}

function ModelSelect({
  addProvidersAt,
  models,
  onChange,
  onNone,
  ref,
  returnFocus,
  value,
  variant,
}: {
  readonly addProvidersAt: ModelPickerProps["addProvidersAt"];
  readonly models: readonly ProviderRows[] | undefined;
  readonly onChange: (choice: ModelChoice) => void;
  readonly onNone: ModelPickerProps["onNone"];
  readonly ref: Ref<ModelPickerHandle> | undefined;
  readonly returnFocus: (() => void) | undefined;
  readonly value: ModelChoice | null;
  readonly variant: ModelPickerVariant | undefined;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const items = useMemo(() => flatItems(models), [models]);
  const selected = findItem(models, value);
  const found = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (needle.length === 0) {
      return items;
    }
    return items.filter((item) =>
      `${item.info.name} ${item.info.model} ${item.providerName}`
        .toLowerCase()
        .includes(needle),
    );
  }, [items, query]);

  useImperativeHandle(
    ref,
    () => ({
      open: () => {
        setQuery("");
        setOpen(true);
      },
    }),
    [],
  );

  const close = () => {
    setOpen(false);
    returnFocus?.();
  };
  const triggerVariant = variant === "ghost" ? "ghost" : "default";

  if (models === undefined) {
    return (
      <Button disabled data-providers-picker="loading">
        Loading models…
      </Button>
    );
  }

  return (
    <>
      <SearchableDropdown.Root<ChoiceItem>
        items={items}
        filteredItems={found}
        isItemEqualToValue={(left, right) => left.key === right.key}
        itemToStringLabel={(item) => item.info.name}
        autoHighlight
        value={selected ?? null}
        open={open}
        onOpenChange={(next) => {
          if (next) {
            setQuery("");
          }
          setOpen(next);
          if (!next) {
            returnFocus?.();
          }
        }}
        onInputValueChange={setQuery}
        onValueChange={(item) => {
          if (item === null) {
            return;
          }
          const same =
            value !== null &&
            value.provider === item.provider &&
            value.model === item.info.model;
          if (!same) {
            onChange({
              provider: item.provider,
              model: item.info.model,
              thinking: value?.thinking ?? "medium",
            });
          }
          close();
        }}
      >
        <SearchableDropdown.Trigger
          aria-label="Model"
          data-providers-model-trigger=""
          data-providers-picker="pick"
          variant={triggerVariant}
        >
          {modelLabel(models, value, true)}
        </SearchableDropdown.Trigger>
        <SearchableDropdown.Portal>
          <SearchableDropdown.Positioner>
            <SearchableDropdown.Popup
              aria-label="Choose a model"
              data-providers-models=""
            >
              <SearchableDropdown.InputGroup>
                <SearchableDropdown.Input
                  aria-label="Search models"
                  data-providers-search=""
                  placeholder="Search models"
                />
              </SearchableDropdown.InputGroup>
              {onNone === undefined ? null : (
                <button
                  type="button"
                  data-providers-no-model=""
                  onClick={() => {
                    if (value !== null) {
                      onNone();
                    }
                    close();
                  }}
                >
                  No model {value === null ? <CheckIcon /> : null}
                </button>
              )}
              <SearchableDropdown.Empty>
                No models found.
              </SearchableDropdown.Empty>
              <SearchableDropdown.List aria-label="Models">
                {query.trim().length > 0
                  ? found.map((item) => (
                      <ModelItem item={item} key={item.key} />
                    ))
                  : groups(items).map(([provider, group]) => (
                      <SearchableDropdown.Group
                        data-providers-group={provider}
                        key={provider}
                      >
                        <SearchableDropdown.GroupLabel>
                          {group[0]?.providerName ?? provider}
                        </SearchableDropdown.GroupLabel>
                        {group.map((item) => (
                          <ModelItem item={item} key={item.key} />
                        ))}
                      </SearchableDropdown.Group>
                    ))}
              </SearchableDropdown.List>
            </SearchableDropdown.Popup>
          </SearchableDropdown.Positioner>
        </SearchableDropdown.Portal>
      </SearchableDropdown.Root>
      {items.length === 0 && addProvidersAt !== undefined ? (
        <Button
          hierarchy="secondary"
          onClick={() => setAdding(true)}
          data-providers-add-provider=""
        >
          Add model provider
        </Button>
      ) : null}
      {adding && addProvidersAt !== undefined ? (
        <AddThing
          kind={ModelProvider}
          onAdded={() => setAdding(false)}
          onClose={() => setAdding(false)}
          workspace={addProvidersAt}
        />
      ) : null}
    </>
  );
}

function ThinkingSelect({
  onChange,
  returnFocus,
  value,
  variant,
}: {
  readonly onChange: (choice: ModelChoice) => void;
  readonly returnFocus: (() => void) | undefined;
  readonly value: ModelChoice;
  readonly variant: ModelPickerVariant | undefined;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dropdown.Root<ThinkingLevel>
      value={value.thinking}
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          returnFocus?.();
        }
      }}
      onValueChange={(next) => {
        if (next !== null && next !== value.thinking) {
          onChange({ ...value, thinking: next });
        }
        setOpen(false);
        returnFocus?.();
      }}
    >
      <Dropdown.Trigger
        aria-label="Thinking level"
        data-providers-thinking=""
        data-providers-picker="pick"
        variant={variant === "ghost" ? "ghost" : "default"}
      >
        <Dropdown.Value>{(level: ThinkingLevel) => level}</Dropdown.Value>
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Positioner>
          <Dropdown.Popup data-providers-levels="">
            <Dropdown.List>
              {THINKING_LEVELS.map((level) => (
                <Dropdown.Item
                  data-providers-level={level}
                  key={level}
                  value={level}
                >
                  <Dropdown.ItemText>{level}</Dropdown.ItemText>
                  <Dropdown.ItemIndicator data-providers-check="" />
                </Dropdown.Item>
              ))}
            </Dropdown.List>
          </Dropdown.Popup>
        </Dropdown.Positioner>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}

function ModelItem({ item }: { readonly item: ChoiceItem }) {
  return (
    <SearchableDropdown.Item
      data-providers-model={item.info.model}
      value={item}
    >
      {item.info.name} <span>({item.providerName})</span>
      <SearchableDropdown.ItemIndicator data-providers-check="" />
    </SearchableDropdown.Item>
  );
}

function flatItems(models: readonly ProviderRows[] | undefined): ChoiceItem[] {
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

function groups(items: readonly ChoiceItem[]): [string, ChoiceItem[]][] {
  const grouped = new Map<string, ChoiceItem[]>();
  for (const item of items) {
    const group = grouped.get(item.provider) ?? [];
    group.push(item);
    grouped.set(item.provider, group);
  }
  return [...grouped.entries()];
}

function findItem(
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

function modelLabel(
  models: readonly ProviderRows[] | undefined,
  value: ModelChoice | null,
  picking: boolean,
): string {
  if (value === null) {
    return picking ? "Choose a model" : "No model chosen";
  }
  const current = findItem(models, value);
  return current === undefined
    ? `${value.model} (${value.provider})`
    : `${current.info.name} (${current.providerName})`;
}
