// A read-only native-details preview of one saved exclusion or only entry.

import { Button } from "@earendil-works/elanor-react";
import { RowNote, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { SessionModelsHold } from "@earendil-works/pi-roam/v1/web/providers";
import { useId, useState } from "react";

import { messages } from "../messages.ts";
import type { ModelMatchResult, PreviewFilter } from "../model-matching.ts";

const PREVIEW_LIST_LIMIT = 10;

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

  const visible = showAll
    ? matches.matches
    : matches.matches.slice(0, PREVIEW_LIST_LIMIT);
  const counts =
    matches.kind === "disabled"
      ? t("matchDisabledCounts", matches.matches.length)
      : t("matchCounts", matches.matches.length);
  return (
    <div
      data-match-state={matches.kind}
      data-filter-match-preview={index}
      data-preview-control=""
      inert={locked}
    >
      <details data-match-details="">
        <summary aria-live="polite" data-match-summary="">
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
            <ul aria-label={t("matchListLabel")} data-match-list="" id={listId}>
              {visible.map((match) => (
                <li data-match-model={match.info.model} key={match.key}>
                  <span data-match-model-name>{match.info.name}</span>
                  {" | "}
                  <code data-match-model-id>{match.info.model}</code>
                  {" | "}
                  <span data-match-provider-name>
                    {match.provider.providerName}
                  </span>
                  {match.provider.name ===
                  match.provider.providerName ? null : (
                    <>
                      {" | "}
                      <span data-match-provider-account>
                        {t("matchProviderAccount", match.provider.name)}
                      </span>
                    </>
                  )}
                </li>
              ))}
            </ul>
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
