// A read-only native-details preview of one saved exclusion or only entry.

import { Button } from "@earendil-works/elanor-react";
import { RowNote, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { SessionModelsHold } from "@earendil-works/pi-roam/v1/web/providers";
import { useId, useState } from "react";

import { messages } from "../messages.ts";
import {
  groupModelMatches,
  type ModelMatchResult,
  type PreviewFilter,
} from "../model-matching.ts";

const PREVIEW_LIST_LIMIT = 10;
const MATCH_STATE_COLORS = {
  applied: "var(--semantic-color-text-positive)",
  "not-applied": "var(--semantic-color-text-secondary)",
} as const;

/** One saved entry's live match count and expandable raw models, computed by the parent form. */
export function ModelMatchPreview({
  catalog,
  catalogEmpty,
  entry,
  index,
  locked,
  matches,
  settling,
}: {
  readonly catalog: SessionModelsHold;
  readonly catalogEmpty: boolean;
  readonly entry: PreviewFilter;
  readonly index: number;
  readonly locked: boolean;
  readonly matches: ModelMatchResult;
  readonly settling: boolean;
}) {
  const { t } = useMessages(messages);
  const [showAll, setShowAll] = useState(false);
  const listId = useId();
  let note: string | undefined;
  let state: string = matches.kind;
  if (settling) {
    note = t("matchLoading");
    state = "updating";
  } else if (matches.kind === "blank") {
    note = t("matchBlank");
  } else if (matches.kind === "invalid-model") {
    note = t("invalidRegex");
  } else if (matches.kind === "invalid-provider") {
    note = t("invalidProvider");
  } else if (catalog.kind === "loading") {
    note = t("matchLoading");
    state = catalog.kind;
  } else if (catalog.kind === "unavailable") {
    note = t("matchUnavailable", catalog.why);
    state = catalog.kind;
  } else if (catalog.kind === "failed") {
    note = t("matchUnavailable", catalog.error);
    state = catalog.kind;
  }
  if (note !== undefined) {
    return (
      <div
        aria-live="polite"
        data-match-state={state}
        data-filter-match-preview={index}
        data-preview-control=""
        inert={locked}
      >
        <RowNote>{note}</RowNote>
      </div>
    );
  }

  const grouped = groupModelMatches(
    matches,
    showAll ? undefined : PREVIEW_LIST_LIMIT,
  );
  const counts =
    matches.kind === "disabled"
      ? t("matchDisabledCounts", matches.matches.length)
      : t("matchCounts", matches.matches.length);
  const stateLabels = {
    applied: t("matchApplied"),
    "not-applied": t("matchNotApplied"),
  };
  return (
    <div
      data-match-state={matches.kind}
      data-filter-match-preview={index}
      data-preview-control=""
      inert={locked}
    >
      <details data-match-details="">
        <summary
          aria-controls={matches.matches.length === 0 ? undefined : listId}
          aria-live="polite"
          data-match-summary=""
        >
          {counts}
        </summary>
        <RowNote>
          {t(
            entry.kind === "exclude" ? "previewExcludeHelp" : "previewOnlyHelp",
          )}
        </RowNote>
        {matches.matches.length === 0 ? (
          <RowNote>
            {catalogEmpty ? t("matchEmptyCatalog") : t("matchNoMatches")}
          </RowNote>
        ) : (
          <>
            <fieldset
              aria-label={t("matchListLabel")}
              data-match-list=""
              id={listId}
              style={{ border: 0, margin: 0, minWidth: 0, padding: 0 }}
            >
              {grouped.providers.map((provider, providerIndex) => {
                const providerHeaderId = `${listId}-provider-${providerIndex}`;
                const providerAccount =
                  provider.accountName === provider.providerName
                    ? ""
                    : ` (${t("matchProviderAccount", provider.accountName)})`;
                const providerLabel = `${provider.providerName}${providerAccount}`;
                return (
                  <section
                    aria-labelledby={providerHeaderId}
                    data-match-provider-account={provider.accountName}
                    data-match-provider-group={provider.provider}
                    data-match-provider-name={provider.providerName}
                    key={provider.provider}
                  >
                    <div data-match-provider-header="" id={providerHeaderId}>
                      {providerLabel}
                    </div>
                    {provider.states.map((stateGroup) => {
                      const stateHeaderId = `${providerHeaderId}-${stateGroup.state}`;
                      const label = stateLabels[stateGroup.state];
                      return (
                        <section
                          aria-labelledby={stateHeaderId}
                          data-match-state-group={stateGroup.state}
                          key={stateGroup.state}
                        >
                          <div
                            data-match-state-count={stateGroup.total}
                            data-match-state-header={stateGroup.state}
                            id={stateHeaderId}
                            style={{
                              color: MATCH_STATE_COLORS[stateGroup.state],
                              fontWeight: 700,
                            }}
                          >
                            {t("matchStateCount", label, stateGroup.total)}
                          </div>
                          <ul>
                            {stateGroup.rows.map((row) => (
                              <li
                                data-match-model={row.match.info.model}
                                data-match-model-state={row.state}
                                data-match-model-status={row.state}
                                data-match-provider={provider.provider}
                                key={row.match.key}
                              >
                                <span data-match-model-name>
                                  {row.match.info.name}
                                </span>
                                {" | "}
                                <code data-match-model-id>
                                  {row.match.info.model}
                                </code>
                              </li>
                            ))}
                          </ul>
                        </section>
                      );
                    })}
                  </section>
                );
              })}
            </fieldset>
            {matches.matches.length > PREVIEW_LIST_LIMIT ? (
              <Button
                type="button"
                aria-controls={listId}
                aria-expanded={showAll}
                data-show-all-matches={index}
                disabled={locked}
                hierarchy="tertiary"
                onClick={() => setShowAll((current) => !current)}
              >
                {showAll
                  ? t("matchShowFewer")
                  : t("matchShowAll", matches.matches.length)}
              </Button>
            ) : null}
          </>
        )}
      </details>
    </div>
  );
}
