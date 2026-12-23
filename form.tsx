// The installation-wide Model filters form: a latest switch with optional provider scope, regex inputs that add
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
} from "./contract.ts";
import { exclusionRegex } from "./filters.ts";
import { messages } from "./messages.ts";

type AddKind = "" | "exclude" | "only" | "recent";

const FULL_WIDTH = { width: "100%" } as const;

/** Set or clear an entry's optional provider scope, trimming the pattern. */
function withProvider(entry: FilterSetting, value: string): FilterSetting {
  const next = { ...entry };
  const provider = value.trim();
  if (provider.length > 0) {
    next.provider = provider;
  } else {
    delete next.provider;
  }
  return next;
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

/** The Pi's provider-scoped latest, exclude, only and recent filters, edited as one draft. */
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
  const dirty = editedDraft !== null;
  const [addKind, setAddKind] = useState<AddKind>("");
  const [providerDraft, setProviderDraft] = useState("");
  const [exclusionDraft, setExclusionDraft] = useState("");
  const [onlyDraft, setOnlyDraft] = useState("");
  const [monthsDraft, setMonthsDraft] = useState("6");
  const [basisDraft, setBasisDraft] = useState<"released" | "updated">(
    "released",
  );
  const [validation, setValidation] = useState<string>();
  const action = useAction(held);
  const { t } = useMessages(messages);

  const edit = (next: readonly FilterSetting[]) => {
    setEditedDraft(next);
    setValidation(undefined);
  };
  const update = (at: number, entry: FilterSetting) =>
    edit(draft.map((current, index) => (index === at ? entry : current)));
  const setLatest = (enabled: boolean) => {
    const at = draft.findIndex((entry) => entry.kind === "latest");
    const current = draft[at];
    if (current?.kind === "latest") {
      update(at, { ...current, enabled });
    } else {
      edit([...draft, { kind: "latest", enabled }]);
    }
  };
  const setLatestProvider = (provider: string) => {
    const at = draft.findIndex((entry) => entry.kind === "latest");
    const current = draft[at];
    if (current !== undefined) {
      update(at, withProvider(current, provider));
    } else {
      edit([
        ...draft,
        withProvider({ kind: "latest", enabled: false }, provider),
      ]);
    }
  };
  const resetAddForm = () => {
    setAddKind("");
    setProviderDraft("");
    setExclusionDraft("");
    setOnlyDraft("");
    setMonthsDraft("6");
    setBasisDraft("released");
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
    if (addKind === "recent") {
      const source = monthsDraft.trim();
      const months = Number(source);
      if (
        !/^\d+$/.test(source) ||
        !Number.isInteger(months) ||
        months < 1 ||
        months > 120
      ) {
        setValidation(t("invalidMonths"));
        return;
      }
      edit([
        ...draft,
        withProvider(
          { kind: "recent", enabled: true, months, basis: basisDraft },
          providerDraft,
        ),
      ]);
      resetAddForm();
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
        providerDraft,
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
        entry.kind === "latest" || entry.kind === "recent"
          ? entry
          : { ...entry, pattern: entry.pattern.trim() };
      return withProvider(normalized, normalized.provider ?? "");
    });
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
        entry.kind === "recent" &&
        (!Number.isInteger(entry.months) ||
          entry.months < 1 ||
          entry.months > 120)
      ) {
        setValidation(t("invalidMonths"));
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
  const latest = draft.find((entry) => entry.kind === "latest");
  const changed =
    dirty ||
    addKind !== "" ||
    providerDraft.length > 0 ||
    exclusionDraft.length > 0 ||
    onlyDraft.length > 0 ||
    monthsDraft !== "6" ||
    basisDraft !== "released";

  return (
    <Stack
      gap="large"
      align="stretch"
      data-model-filters=""
      inert={configure === undefined}
    >
      <RowNote>{t("preferenceDescription")}</RowNote>
      <RowNote>{t("settingsNote")}</RowNote>
      {configure === undefined ? <RowNote>{t("readOnlyNote")}</RowNote> : null}
      <Stack gap="small" align="stretch" data-latest-filter="">
        <FilterHeader
          checked={latest?.enabled ?? false}
          data={{ "data-latest-enabled": "" }}
          description={t("latestDescription")}
          label={t("latestLabel")}
          onChange={setLatest}
        />
        <Field.Root>
          <Field.Label>{t("latestProviderLabel")}</Field.Label>
          <Input
            aria-label={t("latestProviderLabel")}
            autoCapitalize="none"
            data-latest-provider=""
            onChange={(event) => setLatestProvider(event.currentTarget.value)}
            placeholder={t("providerPlaceholder")}
            spellCheck={false}
            style={FULL_WIDTH}
            value={latest?.provider ?? ""}
          />
          <Field.Description>{t("providerDescription")}</Field.Description>
        </Field.Root>
      </Stack>
      {draft.map((entry, index) =>
        entry.kind === "latest" ? null : (
          <Fragment
            key={
              entry.kind === "recent"
                ? `recent-${index}`
                : `${entry.kind}-${entry.pattern}`
            }
          >
            <Separator data-filter-separator="" />
            <Stack gap="small" align="stretch" data-filter-index={index}>
              <FilterHeader
                checked={entry.enabled}
                data={{ "data-filter-enabled": String(index) }}
                description={
                  entry.kind === "recent"
                    ? `${entry.months} ${t("monthsLabel").toLowerCase()} · ${t(
                        entry.basis === "released"
                          ? "releasedBasis"
                          : "updatedBasis",
                      )} — ${t("recentDescription")}`
                    : t(
                        entry.kind === "exclude"
                          ? "excludeDescription"
                          : "onlyDescription",
                      )
                }
                label={
                  entry.kind === "recent"
                    ? t("recentLabel")
                    : t(
                        entry.kind === "exclude"
                          ? "excludeFilterLabel"
                          : "onlyFilterLabel",
                      )
                }
                onChange={(enabled) => update(index, { ...entry, enabled })}
              />
              {entry.kind === "recent" ? null : (
                <Field.Root>
                  <Field.Label>{t("modelRegexLabel")}</Field.Label>
                  <Input
                    aria-label={t("modelRegexLabel")}
                    autoCapitalize="none"
                    data-model-regex-index={index}
                    placeholder={t("modelRegexPlaceholder")}
                    readOnly
                    spellCheck={false}
                    style={FULL_WIDTH}
                    value={entry.pattern}
                  />
                </Field.Root>
              )}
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
              <div>
                <Button
                  aria-label={`${t("removeFilter")} ${index + 1}`}
                  data-remove-filter={index}
                  iconStart={<DeleteIcon />}
                  onClick={() => edit(draft.filter((_, at) => at !== index))}
                  hierarchy="tertiary"
                >
                  {t("removeFilter")}
                </Button>
              </div>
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
                <option value="recent">{t("recentLabel")}</option>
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
            {addKind === "recent" ? (
              <Stack direction="row" gap="small" wrap="wrap">
                <Field.Root>
                  <Field.Label>{t("monthsLabel")}</Field.Label>
                  <Input
                    aria-label={t("monthsLabel")}
                    data-recent-months=""
                    onChange={(event) => {
                      setMonthsDraft(event.currentTarget.value);
                      setValidation(undefined);
                    }}
                    placeholder="6"
                    style={FULL_WIDTH}
                    value={monthsDraft}
                  />
                </Field.Root>
                <Field.Root>
                  <Field.Label>{t("basisLabel")}</Field.Label>
                  <select
                    aria-label={t("basisLabel")}
                    data-recent-basis=""
                    onChange={(event) =>
                      setBasisDraft(
                        event.currentTarget.value as "released" | "updated",
                      )
                    }
                    style={FULL_WIDTH}
                    value={basisDraft}
                  >
                    <option value="released">{t("releasedBasis")}</option>
                    <option value="updated">{t("updatedBasis")}</option>
                  </select>
                </Field.Root>
              </Stack>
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
