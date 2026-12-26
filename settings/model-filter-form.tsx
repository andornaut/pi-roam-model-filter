// The installation-wide Model filters form: latest entries with optional provider scope, regex inputs that add
// exclude/only entries and labeled model/provider controls for each saved pattern. Every commit writes one complete
// normalized draft atomically.

import {
  Button,
  Field,
  Fieldset,
  Heading,
  Input,
  Separator,
  Stack,
  Switch,
} from "@earendil-works/elanor-react";
import {
  AddIcon,
  DeleteIcon,
  ErrorLine,
  RowNote,
  type ThingSettingsProps,
  useAction,
  useMessages,
  ViewAgendaIcon,
} from "@earendil-works/pi-roam/v1/web";
import { Fragment, type ReactNode, useId, useRef, useState } from "react";

import type {
  FilterSetting,
  MODEL_FILTERS_READ,
  ModelFiltersKind,
} from "../contract.ts";
import { exclusionRegex } from "../filters.ts";
import { messages } from "../messages.ts";

type AddKind = "" | "exclude" | "only";

type AddDraft = {
  readonly exclusion: string;
  readonly kind: AddKind;
  readonly only: string;
  readonly provider: string;
};

const EMPTY_ADD: AddDraft = { exclusion: "", kind: "", only: "", provider: "" };
const FULL_WIDTH = { width: "100%" } as const;
const MAX_FILTERS = 100;
const MAX_REGEX_LENGTH = 500;

/** Set or clear an entry's optional provider scope, keeping the raw text so editing never eats keystrokes. */
function withProvider(entry: FilterSetting, value: string): FilterSetting {
  const next = { ...entry };
  if (value.length > 0) {
    next.provider = value;
  } else {
    delete next.provider;
  }
  return next;
}

/** Normalize every entry before validation or writing, without exposing the normalized text as a newer local edit. */
function normalizedFilters(entries: readonly FilterSetting[]): FilterSetting[] {
  return entries.map((entry) => {
    const normalized =
      entry.kind === "latest"
        ? entry
        : { ...entry, pattern: entry.pattern.trim() };
    return withProvider(normalized, (normalized.provider ?? "").trim());
  });
}

/** Compare unnormalized drafts so a whitespace-only edit still commits its trimmed representation. */
function sameFilters(
  left: readonly FilterSetting[],
  right: readonly FilterSetting[],
): boolean {
  return (
    left.length === right.length &&
    left.every((entry, index) => {
      const other = right[index];
      return (
        other !== undefined &&
        entry.kind === other.kind &&
        entry.enabled === other.enabled &&
        entry.provider === other.provider &&
        (entry.kind === "latest" ||
          (other.kind !== "latest" && entry.pattern === other.pattern))
      );
    })
  );
}

/** Row keys ignore editable fields so typing cannot remount an input; occurrences distinguish repeated kinds. */
function keyedEntries(entries: readonly FilterSetting[]) {
  const seen = new Map<string, number>();
  return entries.map((entry) => {
    const occurrence = seen.get(entry.kind) ?? 0;
    seen.set(entry.kind, occurrence + 1);
    return { entry, key: `${entry.kind}:${occurrence}` };
  });
}

/** One labeled text control with an explicit description relationship and raw-value editing. */
function TextField({
  data,
  description,
  label,
  onBlur,
  onChange,
  placeholder,
  readOnly,
  value,
}: {
  readonly data: Readonly<
    Record<`data-${string}`, string | number | undefined>
  >;
  readonly description: string;
  readonly label: string;
  readonly onBlur?: () => void;
  readonly onChange: (value: string) => void;
  readonly placeholder: string;
  readonly readOnly: boolean;
  readonly value: string;
}) {
  const id = useId();
  const descriptionId = `${id}-description`;
  return (
    <Field.Root>
      <Field.Label htmlFor={id}>{label}</Field.Label>
      <Input
        id={id}
        aria-describedby={descriptionId}
        aria-label={label}
        autoCapitalize="none"
        onBlur={onBlur}
        onChange={(event) => onChange(event.currentTarget.value)}
        placeholder={placeholder}
        readOnly={readOnly}
        spellCheck={false}
        style={FULL_WIDTH}
        value={value}
        {...data}
      />
      <Field.Description id={descriptionId}>{description}</Field.Description>
    </Field.Root>
  );
}

/** A filter's type and description, without a list row or a rule around its fields. */
function FilterHeader({
  description,
  label,
  labelId,
}: {
  readonly label: string;
  readonly description: string;
  readonly labelId: string;
}) {
  return (
    <Stack direction="row" gap="auto" align="center" data-filter-header="">
      <Stack gap="xxSmall" style={{ minWidth: 0, flex: 1 }}>
        <Fieldset.Legend id={labelId}>
          <Heading level={4} size={6} data-filter-type-heading="">
            {label}
          </Heading>
        </Fieldset.Legend>
        <RowNote>{description}</RowNote>
      </Stack>
    </Stack>
  );
}

/** One filter's enable switch and optional action, committed on change rather than on blur. */
function EnableSwitch({
  action,
  checked,
  data,
  disabled,
  labelId,
  onChange,
}: {
  readonly action?: ReactNode;
  readonly checked: boolean;
  readonly data: Readonly<Record<`data-${string}`, string | undefined>>;
  readonly disabled: boolean;
  readonly labelId: string;
  readonly onChange: (checked: boolean) => void;
}) {
  return (
    <Stack direction="row" gap="small" align="center" data-filter-actions="">
      <Switch.Root
        id={`${labelId}-switch`}
        aria-labelledby={labelId}
        checked={checked}
        data-commit-immediately=""
        disabled={disabled}
        onCheckedChange={onChange}
        {...data}
      >
        <Switch.Thumb />
      </Switch.Root>
      {action}
    </Stack>
  );
}

/** The Pi's provider-scoped latest, exclude and only filters, edited as one atomic draft. */
export function ModelFilterForm({
  held,
  kept,
  readOnly,
}: ThingSettingsProps<typeof ModelFiltersKind, typeof MODEL_FILTERS_READ>) {
  const stored = held.data.filters;
  const configure = readOnly || kept !== null ? undefined : held.can.edit;
  const [editedDraft, setEditedDraft] = useState<
    readonly FilterSetting[] | null
  >(null);
  const [addDraft, setAddDraft] = useState<AddDraft>(EMPTY_ADD);
  const [validation, setValidation] = useState<string>();
  const action = useAction(held);
  const pendingRef = useRef(false);
  const pointerActionRef = useRef(false);
  const addKindId = useId();
  const filterId = useId();
  const { t } = useMessages(messages);
  const draft = editedDraft ?? stored;
  const rows = keyedEntries(draft);
  const latestIndex = draft.findIndex((entry) => entry.kind === "latest");
  const latest = draft[latestIndex];
  const locked = action.pending || configure === undefined;
  const addKindDescriptionId = `${addKindId}-description`;

  const edit = (next: readonly FilterSetting[]) => {
    if (pendingRef.current || action.pending) {
      return;
    }
    setEditedDraft(next);
    setValidation(undefined);
  };
  const replacement = (at: number, entry: FilterSetting) =>
    draft.map((current, index) => (index === at ? entry : current));
  const update = (at: number, entry: FilterSetting) =>
    edit(replacement(at, entry));

  const validationError = (
    filters: readonly FilterSetting[],
  ): string | undefined => {
    if (filters.length > MAX_FILTERS) {
      return t("tooManyFilters");
    }
    if (filters.filter((entry) => entry.kind === "latest").length > 1) {
      return t("duplicateFilter");
    }
    for (const entry of filters) {
      if (entry.kind !== "latest") {
        if (entry.pattern.length === 0) {
          return t(entry.kind === "exclude" ? "blankExclusion" : "blankOnly");
        }
        if (entry.pattern.length > MAX_REGEX_LENGTH) {
          return t("regexTooLong");
        }
        if (exclusionRegex(entry.pattern) === undefined) {
          return t("invalidRegex");
        }
      }
      if (entry.provider !== undefined) {
        if (entry.provider.length > MAX_REGEX_LENGTH) {
          return t("regexTooLong");
        }
        if (exclusionRegex(entry.provider) === undefined) {
          return t("invalidProvider");
        }
      }
    }
    const keys = filters.flatMap((entry) =>
      entry.kind === "exclude" || entry.kind === "only"
        ? [`${entry.kind}\n${entry.pattern}`]
        : [],
    );
    if (new Set(keys).size !== keys.length) {
      return t("duplicateFilter");
    }
    return undefined;
  };

  /** Validate and write the complete candidate. Add and Remove pass their current draft without applying it early. */
  const commit = (
    candidate: readonly FilterSetting[],
    local: readonly FilterSetting[] | null,
    sentAdd?: AddDraft,
  ) => {
    if (configure === undefined || pendingRef.current || action.pending) {
      return;
    }
    const filters = normalizedFilters(candidate);
    const error = validationError(filters);
    if (error !== undefined) {
      setValidation(error);
      return;
    }
    if (sameFilters(candidate, stored)) {
      if (sentAdd === undefined) {
        setEditedDraft((current) => (current === local ? null : current));
        setValidation(undefined);
      }
      return;
    }
    setValidation(undefined);
    pendingRef.current = true;
    void action
      .run((ctx) => configure.configure({ filters }, ctx))
      .then((result) => {
        pendingRef.current = false;
        if (result.kind !== "done") {
          return;
        }
        setEditedDraft((current) => (current === local ? null : current));
        if (sentAdd !== undefined) {
          setAddDraft((current) => (current === sentAdd ? EMPTY_ADD : current));
        }
        setValidation(undefined);
      });
  };

  const change = (next: readonly FilterSetting[]) => {
    if (pendingRef.current || action.pending) {
      return;
    }
    edit(next);
    commit(next, next);
  };
  const setLatest = (enabled: boolean) => {
    if (latest !== undefined) {
      change(replacement(latestIndex, { ...latest, enabled }));
    } else {
      change([...draft, { kind: "latest", enabled }]);
    }
  };
  const setLatestProvider = (provider: string) => {
    if (latest !== undefined) {
      update(latestIndex, withProvider(latest, provider));
    } else {
      edit([
        ...draft,
        withProvider({ kind: "latest", enabled: false }, provider),
      ]);
    }
  };
  const updateAdd = (next: Partial<AddDraft>) => {
    if (pendingRef.current || action.pending) {
      return;
    }
    setAddDraft((current) => ({ ...current, ...next }));
    setValidation(undefined);
  };
  const submitAdd = () => {
    if (addDraft.kind === "") {
      return;
    }
    const pattern =
      addDraft.kind === "exclude" ? addDraft.exclusion : addDraft.only;
    const entry = withProvider(
      { kind: addDraft.kind, enabled: true, pattern } as FilterSetting,
      addDraft.provider,
    );
    commit([...draft, entry], editedDraft, addDraft);
  };
  const removeAt = (at: number) =>
    commit(
      draft.filter((_, index) => index !== at),
      editedDraft,
    );
  const commitOnBlur = () => {
    if (pointerActionRef.current) {
      pointerActionRef.current = false;
      return;
    }
    commit(draft, editedDraft);
  };
  const removeButton = (at: number) => (
    <div>
      <Button
        type="button"
        aria-label={`${t("removeFilter")} ${at + 1}`}
        data-commit-immediately=""
        data-remove-filter={at}
        disabled={locked}
        iconStart={<DeleteIcon />}
        onClick={() => removeAt(at)}
        hierarchy="tertiary"
      >
        {t("removeFilter")}
      </Button>
    </div>
  );

  return (
    <Stack
      gap="large"
      align="stretch"
      data-model-filters=""
      inert={configure === undefined}
      onKeyDownCapture={() => {
        pointerActionRef.current = false;
      }}
      onPointerCancel={() => {
        pointerActionRef.current = false;
      }}
      onPointerDownCapture={(event) => {
        const target = event.target;
        pointerActionRef.current =
          target instanceof Element &&
          target.closest("[data-commit-immediately]") !== null;
      }}
      onPointerUpCapture={() => {
        pointerActionRef.current = false;
      }}
    >
      <RowNote>{t("preferenceDescription")}</RowNote>
      <RowNote>{t("settingsNote")}</RowNote>
      {configure === undefined ? (
        <RowNote>
          {t(kept !== null ? "configKeptReadOnlyNote" : "readOnlyNote")}
        </RowNote>
      ) : null}
      <Fieldset.Root data-filters-section="">
        <Stack gap="large" align="stretch">
          <Fieldset.Legend>
            <Stack direction="row" gap="xSmall" align="center">
              <ViewAgendaIcon data-filters-title-icon="" />
              <Heading level={3} size={5} data-filters-title="">
                {t("filtersTitle")}
              </Heading>
            </Stack>
          </Fieldset.Legend>
          <Fieldset.Root data-latest-filter="">
            <Stack gap="small" align="stretch">
              <FilterHeader
                description={t("latestDescription")}
                label={t("latestLabel")}
                labelId={`${filterId}-latest-label`}
              />
              <TextField
                data={{ "data-latest-provider": "" }}
                description={t("providerDescription")}
                label={t("latestProviderLabel")}
                onBlur={commitOnBlur}
                onChange={setLatestProvider}
                placeholder={t("providerPlaceholder")}
                readOnly={locked}
                value={latest?.provider ?? ""}
              />
              <EnableSwitch
                action={
                  latest === undefined ? undefined : removeButton(latestIndex)
                }
                checked={latest?.enabled ?? false}
                data={{ "data-latest-enabled": "" }}
                disabled={locked}
                labelId={`${filterId}-latest-label`}
                onChange={setLatest}
              />
            </Stack>
          </Fieldset.Root>
          {rows.map(({ entry, key }, index) =>
            entry.kind === "latest" && index === latestIndex ? null : (
              <Fragment key={key}>
                <Separator data-filter-separator="" />
                <Fieldset.Root
                  data-filter-index={index}
                  data-latest-filter={entry.kind === "latest" ? "" : undefined}
                >
                  <Stack gap="small" align="stretch">
                    <FilterHeader
                      description={t(
                        entry.kind === "latest"
                          ? "latestDescription"
                          : entry.kind === "exclude"
                            ? "excludeDescription"
                            : "onlyDescription",
                      )}
                      label={t(
                        entry.kind === "latest"
                          ? "latestLabel"
                          : entry.kind === "exclude"
                            ? "excludeFilterLabel"
                            : "onlyFilterLabel",
                      )}
                      labelId={`${filterId}-filter-${index}-label`}
                    />
                    {entry.kind === "latest" ? (
                      <TextField
                        data={{ "data-latest-provider": index }}
                        description={t("providerDescription")}
                        label={t("latestProviderLabel")}
                        onBlur={commitOnBlur}
                        onChange={(provider) =>
                          update(index, withProvider(entry, provider))
                        }
                        placeholder={t("providerPlaceholder")}
                        readOnly={locked}
                        value={entry.provider ?? ""}
                      />
                    ) : (
                      <>
                        <TextField
                          data={{ "data-model-regex-index": index }}
                          description={t("modelRegexDescription")}
                          label={t("modelRegexLabel")}
                          onBlur={commitOnBlur}
                          onChange={(pattern) =>
                            update(index, { ...entry, pattern })
                          }
                          placeholder={t("modelRegexPlaceholder")}
                          readOnly={locked}
                          value={entry.pattern}
                        />
                        <TextField
                          data={{ "data-provider-index": index }}
                          description={t("providerDescription")}
                          label={t("providerLabel")}
                          onBlur={commitOnBlur}
                          onChange={(provider) =>
                            update(index, withProvider(entry, provider))
                          }
                          placeholder={t("providerPlaceholder")}
                          readOnly={locked}
                          value={entry.provider ?? ""}
                        />
                      </>
                    )}
                    <EnableSwitch
                      action={removeButton(index)}
                      checked={entry.enabled}
                      data={
                        entry.kind === "latest"
                          ? { "data-latest-enabled": String(index) }
                          : { "data-filter-enabled": String(index) }
                      }
                      disabled={locked}
                      labelId={`${filterId}-filter-${index}-label`}
                      onChange={(enabled) =>
                        change(replacement(index, { ...entry, enabled }))
                      }
                    />
                  </Stack>
                </Fieldset.Root>
              </Fragment>
            ),
          )}
        </Stack>
      </Fieldset.Root>
      <Separator data-add-filter-separator="" />
      <Fieldset.Root data-add-filter-section="">
        <Stack gap="medium" align="stretch">
          <Fieldset.Legend>
            <Stack direction="row" gap="xSmall" align="center">
              <AddIcon data-add-filters-title-icon="" />
              <Heading level={3} size={5} data-add-filter-title="">
                {t("addFiltersTitle")}
              </Heading>
            </Stack>
          </Fieldset.Legend>
          <RowNote>{t("addFiltersDescription")}</RowNote>
          <form
            data-add-filter-form=""
            onSubmit={(event) => {
              event.preventDefault();
              submitAdd();
            }}
          >
            <Stack gap="medium" align="stretch">
              <Field.Root>
                <Field.Label htmlFor={addKindId}>
                  {t("addFilterTypeLabel")}
                </Field.Label>
                <select
                  id={addKindId}
                  aria-describedby={addKindDescriptionId}
                  aria-label={t("addFilterTypeLabel")}
                  data-add-filter-kind=""
                  data-commit-immediately=""
                  disabled={locked}
                  onChange={(event) => {
                    updateAdd({
                      kind: event.currentTarget.value as AddKind,
                    });
                    commit(draft, editedDraft);
                  }}
                  style={FULL_WIDTH}
                  value={addDraft.kind}
                >
                  <option value="">{t("addFilterTypePlaceholder")}</option>
                  <option value="exclude">{t("excludeFilterLabel")}</option>
                  <option value="only">{t("onlyFilterLabel")}</option>
                </select>
                <Field.Description id={addKindDescriptionId}>
                  {t("addFilterTypeDescription")}
                </Field.Description>
              </Field.Root>
              {addDraft.kind === "exclude" ? (
                <TextField
                  data={{ "data-exclusion-input": "" }}
                  description={t("modelRegexDescription")}
                  label={t("excludeLabel")}
                  onBlur={commitOnBlur}
                  onChange={(exclusion) => updateAdd({ exclusion })}
                  placeholder={t("modelRegexPlaceholder")}
                  readOnly={locked}
                  value={addDraft.exclusion}
                />
              ) : null}
              {addDraft.kind === "only" ? (
                <TextField
                  data={{ "data-only-input": "" }}
                  description={t("modelRegexDescription")}
                  label={t("onlyLabel")}
                  onBlur={commitOnBlur}
                  onChange={(only) => updateAdd({ only })}
                  placeholder={t("modelRegexPlaceholder")}
                  readOnly={locked}
                  value={addDraft.only}
                />
              ) : null}
              {addDraft.kind === "" ? null : (
                <TextField
                  data={{ "data-add-provider": "" }}
                  description={t("providerDescription")}
                  label={t("providerLabel")}
                  onBlur={commitOnBlur}
                  onChange={(provider) => updateAdd({ provider })}
                  placeholder={t("providerPlaceholder")}
                  readOnly={locked}
                  value={addDraft.provider}
                />
              )}
              <Stack direction="row" gap="small">
                <Button
                  type="submit"
                  data-commit-immediately=""
                  data-add-filter=""
                  disabled={
                    locked ||
                    addDraft.kind === "" ||
                    draft.length >= MAX_FILTERS
                  }
                  iconStart={<AddIcon />}
                >
                  {t("addFilter")}
                </Button>
              </Stack>
            </Stack>
          </form>
        </Stack>
      </Fieldset.Root>
      <ErrorLine text={validation ?? action.error} />
    </Stack>
  );
}
