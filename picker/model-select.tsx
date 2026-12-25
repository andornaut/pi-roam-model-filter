import { Button, SearchableDropdown } from "@earendil-works/elanor-react";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import {
  ModelProvider,
  type ProviderRows,
} from "@earendil-works/pi-roam/v1/providers";
import {
  AddThing,
  CheckIcon,
  RowNote,
  useMessages,
} from "@earendil-works/pi-roam/v1/web";
import type {
  ModelPickerHandle,
  ModelPickerProps,
  ModelPickerVariant,
} from "@earendil-works/pi-roam/v1/web/providers";
import { type Ref, useImperativeHandle, useMemo, useState } from "react";

import { messages } from "../messages.ts";
import {
  type ChoiceItem,
  findItem,
  flatItems,
  groups,
  modelLabel,
} from "./model-catalog.ts";

export function ModelSelect({
  addProvidersAt,
  catalogEmpty,
  models,
  multiple,
  onChange,
  onNone,
  ref,
  returnFocus,
  value,
  variant,
}: {
  readonly addProvidersAt: ModelPickerProps["addProvidersAt"];
  readonly catalogEmpty: boolean;
  readonly models: readonly ProviderRows[] | undefined;
  readonly multiple: boolean;
  readonly onChange: (choice: ModelChoice) => void;
  readonly onNone: ModelPickerProps["onNone"];
  readonly ref: Ref<ModelPickerHandle> | undefined;
  readonly returnFocus: (() => void) | undefined;
  readonly value: ModelChoice | null;
  readonly variant: ModelPickerVariant | undefined;
}) {
  const { t } = useMessages(messages);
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
          {modelLabel(selected, value, true)}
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
              {multiple ? <RowNote>{t("multipleSettings")}</RowNote> : null}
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
                {items.length === 0 && !catalogEmpty
                  ? t("allModelsFiltered")
                  : "No models found."}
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
      {catalogEmpty && addProvidersAt !== undefined ? (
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
