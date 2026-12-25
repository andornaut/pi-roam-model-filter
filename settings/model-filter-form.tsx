// The installation-wide Model filters form: latest entries with optional provider scope, regex inputs that add
// exclude/only entries and labeled model/provider controls for each saved pattern.
// The whole draft is saved atomically.

import {
  Button,
  Field,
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
} from "@earendil-works/pi-roam/v1/web";
import { Fragment, useId, useState } from "react";

import type {
  FilterSetting,
  MODEL_FILTERS_READ,
  ModelFiltersKind,
} from "../contract.ts";
import { exclusionRegex } from "../filters.ts";
import { messages } from "../messages.ts";

type AddKind = "" | "exclude" | "only";

const FULL_WIDTH = { width: "100%" } as const;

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

/** Row keys ignore editable fields so typing cannot remount an input; occurrences distinguish repeated kinds. */
function keyedEntries(entries: readonly FilterSetting[]) {
  const seen = new Map<string, number>();
  return entries.map((entry) => {
    const occurrence = seen.get(entry.kind) ?? 0;
    seen.set(entry.kind, occurrence + 1);
    return { entry, key: `${entry.kind}:${occurrence}` };
  });
}

/** A filter's type and enable switch, without a list row or a rule around its fields. */
function FilterHeader({
  checked,
  data,
  description,
  label,
  onChange,
}: {
  readonly label: string;
  readonly description: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly data: Readonly<Record<`data-${string}`, string | undefined>>;
}) {
  const id = useId();
  const labelId = `${id}-label`;
  return (
    <Stack direction="row" gap="auto" align="center" data-filter-header="">
      <Stack gap="xxSmall" style={{ minWidth: 0, flex: 1 }}>
        <Heading id={labelId} level={3} size={5} data-filter-type-heading="">
          {label}
        </Heading>
        <RowNote>{description}</RowNote>
      </Stack>
      <Switch.Root
        id={id}
        aria-labelledby={labelId}
        checked={checked}
        onCheckedChange={onChange}
        {...data}
      >
        <Switch.Thumb />
      </Switch.Root>
    </Stack>
  );
}

function LatestProviderField({
  data,
  description,
  label,
  onChange,
  placeholder,
  value,
}: {
  readonly data: string | number;
  readonly description: string;
  readonly label: string;
  readonly onChange: (value: string) => void;
  readonly placeholder: string;
  readonly value: string;
}) {
  return (
    <Field.Root>
      <Field.Label>{label}</Field.Label>
      <Input
        aria-label={label}
        autoCapitalize="none"
        data-latest-provider={data}
        onChange={(event) => onChange(event.currentTarget.value)}
        placeholder={placeholder}
        spellCheck={false}
        style={FULL_WIDTH}
        value={value}
      />
      <Field.Description>{description}</Field.Description>
    </Field.Root>
  );
}

/** The Pi's provider-scoped latest, exclude and only filters, edited as one draft. */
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
  const draft = editedDraft ?? stored;
  const rows = keyedEntries(draft);
  const latestIndex = draft.findIndex((entry) => entry.kind === "latest");
  const latest = draft[latestIndex];
  const dirty = editedDraft !== null;
  const [addKind, setAddKind] = useState<AddKind>("");
  const [providerDraft, setProviderDraft] = useState("");
  const [exclusionDraft, setExclusionDraft] = useState("");
  const [onlyDraft, setOnlyDraft] = useState("");
  const [validation, setValidation] = useState<string>();
  const action = useAction(held);
  const { t } = useMessages(messages);

  const edit = (next: readonly FilterSetting[]) => {
    setEditedDraft(next);
    setValidation(undefined);
  };
  const update = (at: number, entry: FilterSetting) =>
    edit(draft.map((current, index) => (index === at ? entry : current)));
  const addLatest = (entry: FilterSetting) => {
    if (latest !== undefined) {
      setValidation(t("duplicateFilter"));
      return;
    }
    edit([...draft, entry]);
  };
  const setLatest = (enabled: boolean) => {
    if (latest !== undefined) {
      update(latestIndex, { ...latest, enabled });
    } else {
      addLatest({ kind: "latest", enabled });
    }
  };
  const setLatestProvider = (provider: string) => {
    if (latest !== undefined) {
      update(latestIndex, withProvider(latest, provider));
    } else {
      addLatest(withProvider({ kind: "latest", enabled: false }, provider));
    }
  };
  const resetAddForm = () => {
    setAddKind("");
    setProviderDraft("");
    setExclusionDraft("");
    setOnlyDraft("");
    setValidation(undefined);
  };
  const submitAdd = () => {
    if (addKind === "") {
      return;
    }
    const provider = providerDraft.trim();
    if (provider.length > 0 && exclusionRegex(provider) === undefined) {
      setValidation(t("invalidProvider"));
      return;
    }
    const pattern = (addKind === "exclude" ? exclusionDraft : onlyDraft).trim();
    if (pattern.length === 0) {
      setValidation(t(addKind === "exclude" ? "blankExclusion" : "blankOnly"));
      return;
    }
    if (exclusionRegex(pattern) === undefined) {
      setValidation(t("invalidRegex"));
      return;
    }
    if (
      draft.some((entry) => entry.kind === addKind && entry.pattern === pattern)
    ) {
      setValidation(t("duplicateFilter"));
      return;
    }
    edit([
      ...draft,
      withProvider(
        { kind: addKind, enabled: true, pattern } as FilterSetting,
        provider,
      ),
    ]);
    resetAddForm();
  };
  const save = async () => {
    if (configure === undefined) {
      return;
    }
    const filters = draft.map((entry) => {
      const normalized =
        entry.kind === "latest"
          ? entry
          : { ...entry, pattern: entry.pattern.trim() };
      return withProvider(normalized, (normalized.provider ?? "").trim());
    });
    if (filters.filter((entry) => entry.kind === "latest").length > 1) {
      setValidation(t("duplicateFilter"));
      return;
    }
    for (const entry of filters) {
      if (
        (entry.kind === "exclude" || entry.kind === "only") &&
        entry.pattern.length === 0
      ) {
        setValidation(
          t(entry.kind === "exclude" ? "blankExclusion" : "blankOnly"),
        );
        return;
      }
      if (
        (entry.kind === "exclude" || entry.kind === "only") &&
        exclusionRegex(entry.pattern) === undefined
      ) {
        setValidation(t("invalidRegex"));
        return;
      }
      if (
        entry.provider !== undefined &&
        exclusionRegex(entry.provider) === undefined
      ) {
        setValidation(t("invalidProvider"));
        return;
      }
    }
    const keys = filters.flatMap((entry) =>
      entry.kind === "exclude" || entry.kind === "only"
        ? [`${entry.kind}\n${entry.pattern}`]
        : [],
    );
    if (new Set(keys).size !== keys.length) {
      setValidation(t("duplicateFilter"));
      return;
    }
    const result = await action.run((ctx) =>
      configure.configure({ filters }, ctx),
    );
    if (result.kind === "done") {
      setEditedDraft(null);
      setValidation(undefined);
    }
  };
  const cancel = () => {
    setEditedDraft(null);
    resetAddForm();
  };
  const removeAt = (at: number) =>
    edit(draft.filter((_, index) => index !== at));
  const removeButton = (at: number) => (
    <div>
      <Button
        aria-label={`${t("removeFilter")} ${at + 1}`}
        data-remove-filter={at}
        iconStart={<DeleteIcon />}
        onClick={() => removeAt(at)}
        hierarchy="tertiary"
      >
        {t("removeFilter")}
      </Button>
    </div>
  );
  const changed =
    dirty ||
    addKind !== "" ||
    providerDraft.length > 0 ||
    exclusionDraft.length > 0 ||
    onlyDraft.length > 0;

  return (
    <Stack
      gap="large"
      align="stretch"
      data-model-filters=""
      inert={configure === undefined}
    >
      <RowNote>{t("preferenceDescription")}</RowNote>
      <RowNote>{t("settingsNote")}</RowNote>
      {configure === undefined ? (
        <RowNote>
          {t(kept !== null ? "configKeptReadOnlyNote" : "readOnlyNote")}
        </RowNote>
      ) : null}
      <Stack gap="small" align="stretch" data-latest-filter="">
        <FilterHeader
          checked={latest?.enabled ?? false}
          data={{ "data-latest-enabled": "" }}
          description={t("latestDescription")}
          label={t("latestLabel")}
          onChange={setLatest}
        />
        <LatestProviderField
          data=""
          description={t("providerDescription")}
          label={t("latestProviderLabel")}
          onChange={setLatestProvider}
          placeholder={t("providerPlaceholder")}
          value={latest?.provider ?? ""}
        />
        {latest === undefined ? null : removeButton(latestIndex)}
      </Stack>
      {rows.map(({ entry, key }, index) =>
        entry.kind === "latest" && index === latestIndex ? null : (
          <Fragment key={key}>
            <Separator data-filter-separator="" />
            <Stack
              gap="small"
              align="stretch"
              data-filter-index={index}
              data-latest-filter={entry.kind === "latest" ? "" : undefined}
            >
              <FilterHeader
                checked={entry.enabled}
                data={
                  entry.kind === "latest"
                    ? { "data-latest-enabled": String(index) }
                    : { "data-filter-enabled": String(index) }
                }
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
                onChange={(enabled) => update(index, { ...entry, enabled })}
              />
              {entry.kind === "latest" ? (
                <LatestProviderField
                  data={index}
                  description={t("providerDescription")}
                  label={t("latestProviderLabel")}
                  onChange={(provider) =>
                    update(index, withProvider(entry, provider))
                  }
                  placeholder={t("providerPlaceholder")}
                  value={entry.provider ?? ""}
                />
              ) : (
                <>
                  <Field.Root>
                    <Field.Label>{t("modelRegexLabel")}</Field.Label>
                    <Input
                      aria-label={t("modelRegexLabel")}
                      autoCapitalize="none"
                      data-model-regex-index={index}
                      onChange={(event) =>
                        update(index, {
                          ...entry,
                          pattern: event.currentTarget.value,
                        })
                      }
                      placeholder={t("modelRegexPlaceholder")}
                      spellCheck={false}
                      style={FULL_WIDTH}
                      value={entry.pattern}
                    />
                  </Field.Root>
                  <Field.Root>
                    <Field.Label>{t("providerLabel")}</Field.Label>
                    <Input
                      aria-label={t("providerLabel")}
                      autoCapitalize="none"
                      data-provider-index={index}
                      onChange={(event) =>
                        update(
                          index,
                          withProvider(entry, event.currentTarget.value),
                        )
                      }
                      placeholder={t("providerPlaceholder")}
                      spellCheck={false}
                      style={FULL_WIDTH}
                      value={entry.provider ?? ""}
                    />
                  </Field.Root>
                </>
              )}
              {removeButton(index)}
            </Stack>
          </Fragment>
        ),
      )}
      <Stack gap="medium" align="stretch" data-add-filter-section="">
        <Heading level={3} size={5} data-add-filter-title="">
          {t("addFilterTitle")}
        </Heading>
        <form
          data-add-filter-form=""
          onSubmit={(event) => {
            event.preventDefault();
            submitAdd();
          }}
        >
          <Stack gap="medium" align="stretch">
            <Field.Root>
              <Field.Label>{t("addFilterTypeLabel")}</Field.Label>
              <select
                aria-label={t("addFilterTypeLabel")}
                data-add-filter-kind=""
                onChange={(event) => {
                  setAddKind(event.currentTarget.value as AddKind);
                  setValidation(undefined);
                }}
                style={FULL_WIDTH}
                value={addKind}
              >
                <option value="">{t("addFilterTypePlaceholder")}</option>
                <option value="exclude">{t("excludeFilterLabel")}</option>
                <option value="only">{t("onlyFilterLabel")}</option>
              </select>
            </Field.Root>
            {addKind === "exclude" ? (
              <Field.Root>
                <Field.Label>{t("excludeLabel")}</Field.Label>
                <Input
                  aria-label={t("excludeLabel")}
                  autoCapitalize="none"
                  data-exclusion-input=""
                  onChange={(event) => {
                    setExclusionDraft(event.currentTarget.value);
                    setValidation(undefined);
                  }}
                  placeholder={t("modelRegexPlaceholder")}
                  spellCheck={false}
                  style={FULL_WIDTH}
                  value={exclusionDraft}
                />
              </Field.Root>
            ) : null}
            {addKind === "only" ? (
              <Field.Root>
                <Field.Label>{t("onlyLabel")}</Field.Label>
                <Input
                  aria-label={t("onlyLabel")}
                  autoCapitalize="none"
                  data-only-input=""
                  onChange={(event) => {
                    setOnlyDraft(event.currentTarget.value);
                    setValidation(undefined);
                  }}
                  placeholder={t("modelRegexPlaceholder")}
                  spellCheck={false}
                  style={FULL_WIDTH}
                  value={onlyDraft}
                />
              </Field.Root>
            ) : null}
            {addKind === "" ? null : (
              <Field.Root>
                <Field.Label>{t("providerLabel")}</Field.Label>
                <Input
                  aria-label={t("providerLabel")}
                  autoCapitalize="none"
                  data-add-provider=""
                  onChange={(event) => {
                    setProviderDraft(event.currentTarget.value);
                    setValidation(undefined);
                  }}
                  placeholder={t("providerPlaceholder")}
                  spellCheck={false}
                  style={FULL_WIDTH}
                  value={providerDraft}
                />
              </Field.Root>
            )}
            <Stack direction="row" gap="small">
              <Button
                type="submit"
                data-add-filter=""
                disabled={addKind === "" || draft.length >= 100}
                iconStart={<AddIcon />}
              >
                {t("addFilter")}
              </Button>
            </Stack>
          </Stack>
        </form>
      </Stack>
      <Stack direction="row" gap="xSmall">
        <Button
          data-save-filters=""
          disabled={configure === undefined || !dirty || action.pending}
          hierarchy="primary"
          onClick={save}
          pending={action.pending}
        >
          {t("saveFilters")}
        </Button>
        <Button
          data-cancel-filters=""
          disabled={configure === undefined || !changed || action.pending}
          onClick={cancel}
        >
          {t("cancelChanges")}
        </Button>
      </Stack>
      <ErrorLine text={validation ?? action.error} />
    </Stack>
  );
}
