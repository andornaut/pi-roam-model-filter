// Public-Pi-Roam ModelPicker replacement. Only this picker is filtered; Change model… and @mentions keep their
// built-in, unfiltered behavior. Filtering preserves row order and the current choice without changing the catalog.

import { Dropdown, Stack, Text } from "@earendil-works/elanor-react";
import {
  type ModelChoice,
  THINKING_LEVELS,
} from "@earendil-works/pi-roam/v1/harness";
import type { ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import { ValueRow } from "@earendil-works/pi-roam/v1/web";
import type {
  ModelPickerProps,
  ModelPickerVariant,
} from "@earendil-works/pi-roam/v1/web/providers";
import { useMemo, useState } from "react";

import { filterModelRows, filtersOf } from "../filters.ts";
import { useModelFiltersThing } from "../shared.ts";
import { findItem, modelLabel } from "./model-catalog.ts";
import { ModelSelect } from "./model-select.tsx";

type ThinkingLevel = ModelChoice["thinking"];

function usePickerModels(
  models: readonly ProviderRows[] | undefined,
  choice: ModelChoice | null,
) {
  const { hold, multiple, thing } = useModelFiltersThing();
  const stored =
    hold.kind === "ready" && thing !== undefined
      ? hold.held.data.filters
      : undefined;
  const filters = useMemo(
    () => (stored === undefined ? undefined : filtersOf({ filters: stored })),
    [stored],
  );
  const filtered = useMemo(
    () =>
      models === undefined || filters === undefined
        ? models
        : filterModelRows(models, filters, choice),
    [models, filters, choice],
  );
  return { models: filtered, multiple };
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
  const { models, multiple } = usePickerModels(storedModels, value);
  const catalogEmpty =
    storedModels?.every((provider) => provider.models.length === 0) ?? true;
  const current = findItem(models, value);
  const thinking = value !== null && (current?.info.reasoning ?? true);

  if (onChange === undefined) {
    const label = modelLabel(current, value, false);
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
      catalogEmpty={catalogEmpty}
      models={models}
      multiple={multiple}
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
