// The installation-wide Model filters form: a latest switch with optional provider scope, regex inputs that add
// exclude/only entries, and labeled model/provider controls for each saved pattern. The whole draft is saved atomically.

import { Button, Field, Input, Stack } from "@earendil-works/elanor-react";
import {
  AddIcon,
  DeleteIcon,
  ErrorLine,
  RowList,
  RowNote,
  SwitchRow,
  type ThingSettingsProps,
  useAction,
  useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { useLayoutEffect, useState } from "react";
import type {
  FilterSetting,
  MODEL_FILTERS_READ,
  ModelFiltersKind,
} from "./contract.ts";
import { exclusionRegex } from "./filters.ts";
import { messages } from "./messages.ts";

/** Set or clear an entry's optional provider scope, trimming the pattern. */
function withProvider(entry: FilterSetting, value: string): FilterSetting {
  const next = { ...entry };
  const provider = value.trim();
  if (provider.length > 0) next.provider = provider;
  else delete next.provider;
  return next;
}

/** The Pi's provider-scoped latest, exclude, only and recent filters, edited as one draft. */
export function ModelFilterForm({
  held,
  readOnly,
  kept,
}: ThingSettingsProps<typeof ModelFiltersKind, typeof MODEL_FILTERS_READ>) {
  const stored = held.data.filters;
  const configure = readOnly || kept !== null ? undefined : held.can.edit;
  const [draft, setDraft] = useState<readonly FilterSetting[]>(stored);
  const [exclusionDraft, setExclusionDraft] = useState("");
  const [onlyDraft, setOnlyDraft] = useState("");
  const [monthsDraft, setMonthsDraft] = useState("6");
  const [basisDraft, setBasisDraft] = useState<"released" | "updated">(
    "released",
  );
  const [dirty, setDirty] = useState(false);
  const [validation, setValidation] = useState<string>();
  const action = useAction(held);
  const { t } = useMessages(messages);

  useLayoutEffect(() => {
    if (!dirty) setDraft(stored);
  }, [stored, dirty]);

  const edit = (next: readonly FilterSetting[]) => {
    setDraft(next);
    setDirty(true);
    setValidation(undefined);
  };
  const update = (at: number, entry: FilterSetting) =>
    edit(draft.map((current, index) => (index === at ? entry : current)));
  const setLatest = (enabled: boolean) => {
    const at = draft.findIndex((entry) => entry.kind === "latest");
    const current = draft[at];
    if (current?.kind === "latest") update(at, { ...current, enabled });
    else edit([...draft, { kind: "latest", enabled }]);
  };
  const setLatestProvider = (provider: string) => {
    const at = draft.findIndex((entry) => entry.kind === "latest");
    const current = draft[at];
    if (current !== undefined) update(at, withProvider(current, provider));
    else
      edit([
        ...draft,
        withProvider({ kind: "latest", enabled: false }, provider),
      ]);
  };
  const addPattern = (kind: "exclude" | "only") => {
    const pattern = (kind === "exclude" ? exclusionDraft : onlyDraft).trim();
    if (pattern.length === 0)
      return setValidation(
        t(kind === "exclude" ? "blankExclusion" : "blankOnly"),
      );
    if (exclusionRegex(pattern) === undefined)
      return setValidation(t("invalidRegex"));
    if (draft.some((entry) => entry.kind === kind && entry.pattern === pattern))
      return setValidation(t("duplicateFilter"));
    edit([...draft, { kind, enabled: true, pattern } as FilterSetting]);
    if (kind === "exclude") setExclusionDraft("");
    else setOnlyDraft("");
  };
  const addRecent = () => {
    const source = monthsDraft.trim();
    const months = Number(source);
    if (
      !/^\d+$/.test(source) ||
      !Number.isInteger(months) ||
      months < 1 ||
      months > 120
    )
      return setValidation(t("invalidMonths"));
    edit([
      ...draft,
      { kind: "recent", enabled: true, months, basis: basisDraft },
    ]);
  };
  const save = async () => {
    if (configure === undefined) return;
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
      )
        return setValidation(
          t(entry.kind === "exclude" ? "blankExclusion" : "blankOnly"),
        );
      if (
        (entry.kind === "exclude" || entry.kind === "only") &&
        exclusionRegex(entry.pattern) === undefined
      )
        return setValidation(t("invalidRegex"));
      if (
        entry.kind === "recent" &&
        (!Number.isInteger(entry.months) ||
          entry.months < 1 ||
          entry.months > 120)
      )
        return setValidation(t("invalidMonths"));
      if (
        entry.provider !== undefined &&
        exclusionRegex(entry.provider) === undefined
      )
        return setValidation(t("invalidProvider"));
    }
    const keys = filters.flatMap((entry) =>
      entry.kind === "exclude" || entry.kind === "only"
        ? [`${entry.kind}\n${entry.pattern}`]
        : [],
    );
    if (new Set(keys).size !== keys.length)
      return setValidation(t("duplicateFilter"));
    const result = await action.run((ctx) =>
      configure.configure({ filters }, ctx),
    );
    if (result.kind === "done") {
      setDraft(filters);
      setDirty(false);
      setValidation(undefined);
    }
  };
  const cancel = () => {
    setDraft(stored);
    setExclusionDraft("");
    setOnlyDraft("");
    setMonthsDraft("6");
    setBasisDraft("released");
    setDirty(false);
    setValidation(undefined);
  };
  const latest = draft.find((entry) => entry.kind === "latest");
  const changed =
    dirty ||
    exclusionDraft.length > 0 ||
    onlyDraft.length > 0 ||
    monthsDraft !== "6" ||
    basisDraft !== "released";

  return (
    <Stack gap="small" data-model-filters="" inert={configure === undefined}>
      <RowNote>{t("preferenceDescription")}</RowNote>
      <RowNote>{t("settingsNote")}</RowNote>
      {configure === undefined ? <RowNote>{t("readOnlyNote")}</RowNote> : null}
      <RowList>
        <SwitchRow
          checked={latest?.enabled ?? false}
          data={{ "data-latest-enabled": "" }}
          description={t("latestDescription")}
          label={t("latestLabel")}
          onChange={setLatest}
        />
      </RowList>
      <Field.Root>
        <Field.Label>{t("latestProviderLabel")}</Field.Label>
        <Input
          aria-label={t("latestProviderLabel")}
          autoCapitalize="none"
          data-latest-provider=""
          onChange={(event) => setLatestProvider(event.currentTarget.value)}
          placeholder={t("providerPlaceholder")}
          spellCheck={false}
          value={latest?.provider ?? ""}
        />
        <Field.Description>{t("providerDescription")}</Field.Description>
      </Field.Root>
      {draft.map((entry, index) =>
        entry.kind === "latest" ? null : (
          <Stack
            gap="xxSmall"
            data-filter-index={index}
            key={
              entry.kind === "recent"
                ? `recent-${index}`
                : `${entry.kind}-${entry.pattern}`
            }
          >
            <RowList>
              <SwitchRow
                checked={entry.enabled}
                data={{ "data-filter-enabled": String(index) }}
                description={t(
                  entry.kind === "recent"
                    ? "recentDescription"
                    : entry.kind === "exclude"
                      ? "excludeDescription"
                      : "onlyDescription",
                )}
                label={
                  entry.kind === "recent"
                    ? `${entry.months} ${t("monthsLabel").toLowerCase()} · ${t(entry.basis === "released" ? "releasedBasis" : "updatedBasis")}`
                    : t(
                        entry.kind === "exclude"
                          ? "excludeFilterLabel"
                          : "onlyFilterLabel",
                      )
                }
                onChange={(enabled) => update(index, { ...entry, enabled })}
              />
            </RowList>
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
                  update(index, withProvider(entry, event.currentTarget.value))
                }
                placeholder={t("providerPlaceholder")}
                spellCheck={false}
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
        ),
      )}
      <Field.Root>
        <Field.Label>{t("excludeLabel")}</Field.Label>
        <Stack direction="row" gap="xSmall" wrap="wrap">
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
            value={exclusionDraft}
          />
          <Button
            data-add-exclusion=""
            disabled={draft.length >= 100}
            iconStart={<AddIcon />}
            onClick={() => addPattern("exclude")}
          >
            {t("addExclusion")}
          </Button>
        </Stack>
      </Field.Root>
      <Field.Root>
        <Field.Label>{t("onlyLabel")}</Field.Label>
        <Stack direction="row" gap="xSmall" wrap="wrap">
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
            value={onlyDraft}
          />
          <Button
            data-add-only=""
            disabled={draft.length >= 100}
            iconStart={<AddIcon />}
            onClick={() => addPattern("only")}
          >
            {t("addOnly")}
          </Button>
        </Stack>
      </Field.Root>
      <Stack direction="row" gap="xSmall" wrap="wrap">
        <Input
          aria-label={t("monthsLabel")}
          data-recent-months=""
          onChange={(event) => {
            setMonthsDraft(event.currentTarget.value);
            setValidation(undefined);
          }}
          placeholder="6"
          value={monthsDraft}
        />
        <select
          aria-label={t("basisLabel")}
          data-recent-basis=""
          onChange={(event) =>
            setBasisDraft(event.currentTarget.value as "released" | "updated")
          }
          value={basisDraft}
        >
          <option value="released">{t("releasedBasis")}</option>
          <option value="updated">{t("updatedBasis")}</option>
        </select>
        <Button
          data-add-recent=""
          disabled={draft.length >= 100}
          iconStart={<AddIcon />}
          onClick={addRecent}
        >
          {t("addRecent")}
        </Button>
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
