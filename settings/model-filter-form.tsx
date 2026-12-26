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
import type { ProviderRows } from "@earendil-works/pi-roam/v1/providers";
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
import { useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import {
  type FocusEvent,
  Fragment,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

import type {
  FilterSetting,
  MODEL_FILTERS_READ,
  ModelFiltersKind,
} from "../contract.ts";
import { exclusionRegex } from "../filters.ts";
import { messages } from "../messages.ts";
import { previewModelMatches } from "../model-matching.ts";
import { ModelMatchPreview } from "./model-match-preview.tsx";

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
const PREVIEW_DEBOUNCE_MS = 200;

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

/** Settle regex edits briefly, while enable and row-structure changes stay immediate. */
function usePreviewFilters(filters: readonly FilterSetting[]) {
  const patternKey = JSON.stringify(
    filters.flatMap((entry) =>
      entry.kind === "latest" ? [] : [[entry.pattern, entry.provider ?? ""]],
    ),
  );
  const structureKey = JSON.stringify(filters.map((entry) => entry.kind));
  const latest = useRef(filters);
  const revision = useRef(0);
  useEffect(() => {
    latest.current = filters;
  }, [filters]);
  const [settled, setSettled] = useState(() => ({
    key: patternKey,
    structure: structureKey,
    length: filters.length,
    filters,
  }));
  useEffect(() => {
    const current = ++revision.current;
    const timer = setTimeout(() => {
      if (revision.current !== current) {
        return;
      }
      const currentFilters = latest.current;
      setSettled({
        key: patternKey,
        structure: structureKey,
        length: currentFilters.length,
        filters: currentFilters,
      });
    }, PREVIEW_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [patternKey, structureKey]);
  const settling =
    settled.key !== patternKey &&
    settled.structure === structureKey &&
    settled.length === filters.length;
  return {
    filters: settling ? settled.filters : filters,
    refresh: () => {
      revision.current += 1;
      setSettled({
        key: patternKey,
        structure: structureKey,
        length: filters.length,
        filters,
      });
    },
    settling,
  };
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
  readonly onBlur: (event: FocusEvent<HTMLInputElement>) => void;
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
}: {
  readonly label: string;
  readonly description: string;
}) {
  const id = useId();
  const labelId = `${id}-label`;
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

/** One filter's labeled enable switch, committed on change rather than on blur. */
function EnableSwitch({
  checked,
  data,
  disabled,
  onChange,
}: {
  readonly checked: boolean;
  readonly data: Readonly<Record<`data-${string}`, string | undefined>>;
  readonly disabled: boolean;
  readonly onChange: (checked: boolean) => void;
}) {
  const { t } = useMessages(messages);
  const id = useId();
  const labelId = `${id}-label`;
  const descriptionId = `${id}-description`;
  return (
    <Field.Root>
      <Stack direction="row" gap="small" align="center" data-filter-enable="">
        <Switch.Root
          id={id}
          aria-labelledby={labelId}
          aria-describedby={descriptionId}
          checked={checked}
          data-commit-immediately=""
          disabled={disabled}
          onCheckedChange={onChange}
          {...data}
        >
          <Switch.Thumb />
        </Switch.Root>
        <Field.Label id={labelId} htmlFor={id}>
          {t("enabledLabel")}
        </Field.Label>
      </Stack>
      <Field.Description id={descriptionId}>
        {t("enabledHelp")}
      </Field.Description>
    </Field.Root>
  );
}

/** The Pi's provider-scoped latest, exclude and only filters, edited as one atomic draft. */
export function ModelFilterForm({
  held,
  kept,
  readOnly,
  workspace,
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
  const { t } = useMessages(messages);
  const catalog = useSessionModels(workspace, "new");
  const draft = editedDraft ?? stored;
  const {
    filters: previewFilters,
    refresh: refreshPreview,
    settling: previewSettling,
  } = usePreviewFilters(draft);
  const rows = keyedEntries(draft);
  const latestIndex = draft.findIndex((entry) => entry.kind === "latest");
  const latest = draft[latestIndex];
  const models = useMemo<readonly ProviderRows[]>(
    () => (catalog.kind === "ready" ? catalog.rows : []),
    [catalog],
  );
  const matchResults = useMemo(
    () =>
      draft.map((entry, index) => {
        if (entry.kind === "latest") {
          return undefined;
        }
        const settledEntry = previewFilters[index];
        const previewEntry =
          previewFilters.length === draft.length &&
          settledEntry?.kind === entry.kind
            ? settledEntry
            : entry;
        return previewModelMatches(previewEntry, models);
      }),
    [draft, models, previewFilters],
  );
  const catalogEmpty = models.every((row) => row.models.length === 0);
  const hasPreviewable = rows.some(({ entry }) => entry.kind !== "latest");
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
  const commitOnBlur = (event?: FocusEvent<HTMLInputElement>) => {
    const target = event?.relatedTarget;
    if (
      target instanceof Element &&
      target.closest("[data-preview-control]") !== null
    ) {
      pointerActionRef.current = false;
      return;
    }
    if (pointerActionRef.current) {
      pointerActionRef.current = false;
      return;
    }
    commit(draft, editedDraft);
  };
  const commitEntryOnBlur = (event: FocusEvent<HTMLInputElement>) => {
    refreshPreview();
    commitOnBlur(event);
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
          target.closest(
            "[data-commit-immediately], [data-preview-control]",
          ) !== null;
      }}
      onPointerUpCapture={() => {
        pointerActionRef.current = false;
      }}
    >
      <RowNote>{t("preferenceDescription")}</RowNote>
      <RowNote>{t("settingsNote")}</RowNote>
      {hasPreviewable ? <RowNote>{t("matchCatalogScope")}</RowNote> : null}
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
                checked={latest?.enabled ?? false}
                data={{ "data-latest-enabled": "" }}
                disabled={locked}
                onChange={setLatest}
              />
              {latest === undefined ? null : removeButton(latestIndex)}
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
                          onBlur={commitEntryOnBlur}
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
                          onBlur={commitEntryOnBlur}
                          onChange={(provider) =>
                            update(index, withProvider(entry, provider))
                          }
                          placeholder={t("providerPlaceholder")}
                          readOnly={locked}
                          value={entry.provider ?? ""}
                        />
                      </>
                    )}
                    {entry.kind === "latest" ? null : (
                      <ModelMatchPreview
                        catalog={catalog}
                        catalogEmpty={catalogEmpty}
                        entry={entry}
                        index={index}
                        locked={locked}
                        matches={matchResults[index]!}
                        settling={previewSettling}
                      />
                    )}
                    <EnableSwitch
                      checked={entry.enabled}
                      data={
                        entry.kind === "latest"
                          ? { "data-latest-enabled": String(index) }
                          : { "data-filter-enabled": String(index) }
                      }
                      disabled={locked}
                      onChange={(enabled) =>
                        change(replacement(index, { ...entry, enabled }))
                      }
                    />
                    {removeButton(index)}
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
