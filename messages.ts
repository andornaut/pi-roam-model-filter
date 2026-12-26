// Text shown by the installation-wide Model filters Settings thing, its form and ModelPicker.

import { modelFilterPlugin } from "./plugin.ts";

export const messages = modelFilterPlugin.messages({
  en: {
    preferenceTitle: "Model filters",
    preferenceDescription:
      "Choose which models ModelPicker shows for this Pi. Every enabled filter must pass.",
    allModelsFiltered:
      "All models are hidden by model filters. Open Pi → Settings → Model filters to change them.",
    tickRead: "Read the installation-wide model filters",
    tickEdit: "Edit the installation-wide model filters",
    readOnlyNote: "Read-only here. Edit at the Pi-root Settings thing.",
    configKeptReadOnlyNote:
      "Read-only here. These filters come from configuration; edit the configuration to change them.",
    multipleSettings: [
      "More than one installation-wide Model filters Settings thing was found.",
      "Showing the full catalog until this is resolved.",
    ].join(" "),
    settingsNote: [
      "Only ModelPicker is filtered. The current choice and other model lists are unchanged.",
      "Missing or ambiguous Settings show all models.",
    ].join(" "),
    filtersTitle: "Filters",
    enabledLabel: "Enabled",
    enabledHelp: "Disabled entries stay in the list but are not applied.",
    latestLabel: "Latest versions only",
    latestDescription: "Hide superseded model versions.",
    latestProviderLabel: "Provider regex (optional)",
    excludeLabel: "Model regex (exclusion)",
    excludeFilterLabel: "Exclusion filter",
    excludeDescription: "Hide matching model IDs or names.",
    onlyLabel: "Model regex (only)",
    onlyFilterLabel: "Only filter",
    onlyDescription: "Show only matching model IDs or names.",
    modelRegexLabel: "Model regex",
    modelRegexDescription: "Matches model IDs or names, case-insensitively.",
    modelRegexPlaceholder: "^mistral[- ]5\\b",
    providerLabel: "Provider regex (optional)",
    providerDescription:
      "Matches provider account or type name, case-insensitively. Blank means all providers.",
    providerPlaceholder: "^mistral$",
    matchCatalogScope:
      "Match previews use the unfiltered catalog of models offered to new sessions.",
    matchLoading: "Checking model matches...",
    matchUnavailable: (reason: string) =>
      `Model matches are unavailable. ${reason}`,
    matchBlank: "Enter a model regex to preview matches.",
    matchCounts: (count: number) =>
      `${count} ${count === 1 ? "match" : "matches"}`,
    matchDisabledCounts: (count: number) =>
      `Disabled, would match ${count} ${count === 1 ? "model" : "models"}`,
    matchNoMatches: "No models offered to new sessions match this pattern.",
    matchEmptyCatalog: "No models are offered to new sessions.",
    matchListLabel: "Matching models",
    matchShowAll: (count: number) =>
      `Show all ${count} ${count === 1 ? "model" : "models"}`,
    matchShowFewer: "Show fewer",
    matchApplied: "Applied",
    matchNotApplied: "Not applied",
    matchStateCount: (label: string, count: number) => `${label} (${count})`,
    matchProviderAccount: (name: string) => `Account: ${name}`,
    previewExcludeHelp:
      "If this entry is enabled, matching in-scope models would be hidden by this exclusion filter.",
    previewOnlyHelp: [
      "If this entry is enabled, matching in-scope models satisfy this only filter",
      "and nonmatching in-scope models are hidden by it.",
      "Other enabled filters still apply.",
    ].join(" "),
    addFiltersTitle: "Add filters",
    addFiltersDescription:
      "Append an exclusion or only rule to the list above.",
    addFilterTypeLabel: "Filter type",
    addFilterTypeDescription: "Choose the kind of rule to create.",
    addFilterTypePlaceholder: "Choose filter type",
    addFilter: "Add filter",
    removeFilter: "Remove filter",
    blankExclusion: "Model regex (exclusion) cannot be blank.",
    blankOnly: "Model regex (only) cannot be blank.",
    invalidRegex: "Enter a valid JavaScript regular expression.",
    invalidProvider: "Enter a valid provider regular expression.",
    duplicateFilter: "That filter is already in the list.",
    tooManyFilters: "The filter list cannot exceed 100 entries.",
    regexTooLong: "Model and provider regexes must be 500 characters or fewer.",
  },
});
