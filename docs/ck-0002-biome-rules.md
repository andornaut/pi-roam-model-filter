# ck-0002 Biome 2.6.11 enabled-rule inventory

Source revision: `522d2c6b2754ca231033724e250a231de2c1bd87`.

Selection: recommended rules with no domains, plus recommended React-domain rules; nursery excluded; correctness/useExhaustiveDependencies explicitly enabled; style/noNonNullAssertion explicitly disabled.

Parsed 729 rule files; 191 rules are enabled. No rule files remain unexamined.

Manual exclusions:

- `correctness/noUnresolvedImports`: recommended defaults to false; Project domain is not enabled.
- `performance/noDelete`: recommended defaults to false.

## Coverage result

- **covered**: 142
- **dropped**: 31
- **covered-by-tsc**: 18

Coverage uses the computed ESLint source configuration, typescript-eslint compiler-coverage overrides, and the explicit aliases in the JSON evidence. Dropped rules are deliberate evidence gaps, not silent omissions.

| Group       | Rule                                     | Coverage       | Evidence                                                                                                                        |
| ----------- | ---------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| a11y        | noAccessKey                              | covered        | jsx-a11y/no-access-key                                                                                                          |
| a11y        | noAmbiguousAnchorText                    | covered        | jsx-a11y/anchor-ambiguous-text                                                                                                  |
| a11y        | noAriaHiddenOnFocusable                  | covered        | jsx-a11y/no-aria-hidden-on-focusable                                                                                            |
| a11y        | noAriaUnsupportedElements                | covered        | jsx-a11y/aria-unsupported-elements                                                                                              |
| a11y        | noAutofocus                              | covered        | jsx-a11y/no-autofocus                                                                                                           |
| a11y        | noDistractingElements                    | covered        | jsx-a11y/no-distracting-elements                                                                                                |
| a11y        | noHeaderScope                            | covered        | jsx-a11y/scope                                                                                                                  |
| a11y        | noInteractiveElementToNoninteractiveRole | covered        | jsx-a11y/no-interactive-element-to-noninteractive-role                                                                          |
| a11y        | noLabelWithoutControl                    | covered        | jsx-a11y/label-has-associated-control                                                                                           |
| a11y        | noNoninteractiveElementToInteractiveRole | covered        | jsx-a11y/no-noninteractive-element-to-interactive-role                                                                          |
| a11y        | noNoninteractiveTabindex                 | covered        | jsx-a11y/no-noninteractive-tabindex                                                                                             |
| a11y        | noPositiveTabindex                       | covered        | jsx-a11y/tabindex-no-positive                                                                                                   |
| a11y        | noRedundantAlt                           | covered        | jsx-a11y/img-redundant-alt                                                                                                      |
| a11y        | noRedundantRoles                         | covered        | jsx-a11y/no-redundant-roles                                                                                                     |
| a11y        | noStaticElementInteractions              | covered        | jsx-a11y/no-static-element-interactions                                                                                         |
| a11y        | noSvgWithoutTitle                        | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| a11y        | useAltText                               | covered        | jsx-a11y/alt-text                                                                                                               |
| a11y        | useAnchorContent                         | covered        | jsx-a11y/anchor-has-content                                                                                                     |
| a11y        | useAriaActivedescendantWithTabindex      | covered        | jsx-a11y/aria-activedescendant-has-tabindex                                                                                     |
| a11y        | useAriaPropsForRole                      | covered        | jsx-a11y/role-has-required-aria-props                                                                                           |
| a11y        | useAriaPropsSupportedByRole              | covered        | jsx-a11y/role-supports-aria-props                                                                                               |
| a11y        | useButtonType                            | covered        | react/button-has-type                                                                                                           |
| a11y        | useFocusableInteractive                  | covered        | jsx-a11y/interactive-supports-focus                                                                                             |
| a11y        | useHeadingContent                        | covered        | jsx-a11y/heading-has-content                                                                                                    |
| a11y        | useHtmlLang                              | covered        | jsx-a11y/html-has-lang                                                                                                          |
| a11y        | useIframeTitle                           | covered        | jsx-a11y/iframe-has-title                                                                                                       |
| a11y        | useKeyWithClickEvents                    | covered        | jsx-a11y/click-events-have-key-events                                                                                           |
| a11y        | useKeyWithMouseEvents                    | covered        | jsx-a11y/mouse-events-have-key-events                                                                                           |
| a11y        | useMediaCaption                          | covered        | jsx-a11y/media-has-caption                                                                                                      |
| a11y        | useSemanticElements                      | covered        | jsx-a11y/prefer-tag-over-role                                                                                                   |
| a11y        | useValidAnchor                           | covered        | jsx-a11y/anchor-is-valid                                                                                                        |
| a11y        | useValidAriaProps                        | covered        | jsx-a11y/aria-props                                                                                                             |
| a11y        | useValidAriaRole                         | covered        | jsx-a11y/aria-role                                                                                                              |
| a11y        | useValidAriaValues                       | covered        | jsx-a11y/aria-proptypes                                                                                                         |
| a11y        | useValidAutocomplete                     | covered        | jsx-a11y/autocomplete-valid                                                                                                     |
| a11y        | useValidLang                             | covered        | jsx-a11y/lang                                                                                                                   |
| complexity  | noAdjacentSpacesInRegex                  | covered        | no-regex-spaces                                                                                                                 |
| complexity  | noArguments                              | covered        | prefer-rest-params                                                                                                              |
| complexity  | noBannedTypes                            | covered        | @typescript-eslint/no-empty-object-type, @typescript-eslint/no-unsafe-function-type, @typescript-eslint/no-wrapper-object-types |
| complexity  | noCommaOperator                          | covered        | no-sequences                                                                                                                    |
| complexity  | noEmptyTypeParameters                    | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| complexity  | noExtraBooleanCast                       | covered        | no-extra-boolean-cast                                                                                                           |
| complexity  | noFlatMapIdentity                        | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| complexity  | noStaticOnlyClass                        | covered        | @typescript-eslint/no-extraneous-class                                                                                          |
| complexity  | noThisInStatic                           | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| complexity  | noUselessCatch                           | covered        | no-useless-catch                                                                                                                |
| complexity  | noUselessConstructor                     | covered        | @typescript-eslint/no-useless-constructor                                                                                       |
| complexity  | noUselessContinue                        | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| complexity  | noUselessEmptyExport                     | covered        | @typescript-eslint/no-useless-empty-export                                                                                      |
| complexity  | noUselessEscapeInRegex                   | covered        | no-useless-escape                                                                                                               |
| complexity  | noUselessFragments                       | covered        | react/jsx-no-useless-fragment                                                                                                   |
| complexity  | noUselessLabel                           | covered        | no-extra-label                                                                                                                  |
| complexity  | noUselessLoneBlockStatements             | covered        | no-lone-blocks                                                                                                                  |
| complexity  | noUselessRename                          | covered        | no-useless-rename                                                                                                               |
| complexity  | noUselessStringRaw                       | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| complexity  | noUselessSwitchCase                      | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| complexity  | noUselessTernary                         | covered        | no-unneeded-ternary                                                                                                             |
| complexity  | noUselessThisAlias                       | covered        | @typescript-eslint/no-this-alias                                                                                                |
| complexity  | noUselessTypeConstraint                  | covered        | @typescript-eslint/no-unnecessary-type-constraint                                                                               |
| complexity  | noUselessUndefinedInitialization         | covered        | no-undef-init                                                                                                                   |
| complexity  | useArrowFunction                         | covered        | prefer-arrow-callback                                                                                                           |
| complexity  | useDateNow                               | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| complexity  | useFlatMap                               | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| complexity  | useIndexOf                               | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| complexity  | useLiteralKeys                           | covered        | dot-notation                                                                                                                    |
| complexity  | useMathMinMax                            | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| complexity  | useNumericLiterals                       | covered        | prefer-numeric-literals                                                                                                         |
| complexity  | useOptionalChain                         | dropped        | @typescript-eslint/prefer-optional-chain requires type information; recipe v2 uses the untyped workspace-kit configuration      |
| complexity  | useRegexLiterals                         | covered        | prefer-regex-literals                                                                                                           |
| complexity  | useSimpleNumberKeys                      | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| correctness | noChildrenProp                           | covered        | react/no-children-prop                                                                                                          |
| correctness | noComponentHookFactories                 | covered        | react-hooks/component-hook-factories                                                                                            |
| correctness | noConstantCondition                      | covered        | no-constant-condition                                                                                                           |
| correctness | noConstantMathMinMaxClamp                | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| correctness | noConstAssign                            | covered-by-tsc | typescript-eslint/eslint-recommended disables the core rule because TypeScript covers it                                        |
| correctness | noConstructorReturn                      | covered        | no-constructor-return                                                                                                           |
| correctness | noEmptyCharacterClassInRegex             | covered        | no-empty-character-class                                                                                                        |
| correctness | noEmptyPattern                           | covered        | no-empty-pattern                                                                                                                |
| correctness | noGlobalObjectCalls                      | covered-by-tsc | typescript-eslint/eslint-recommended disables the core rule because TypeScript covers it                                        |
| correctness | noInnerDeclarations                      | covered        | no-inner-declarations                                                                                                           |
| correctness | noInvalidBuiltinInstantiation            | covered-by-tsc | typescript-eslint/eslint-recommended disables the core rule because TypeScript covers it                                        |
| correctness | noInvalidConstructorSuper                | covered-by-tsc | typescript-eslint/eslint-recommended disables the core rule because TypeScript covers it                                        |
| correctness | noInvalidUseBeforeDeclaration            | covered        | @typescript-eslint/no-use-before-define                                                                                         |
| correctness | noJsxNamespace                           | covered        | react/no-namespace                                                                                                              |
| correctness | noNonoctalDecimalEscape                  | covered        | no-nonoctal-decimal-escape                                                                                                      |
| correctness | noPrecisionLoss                          | covered        | no-loss-of-precision                                                                                                            |
| correctness | noRenderReturnValue                      | covered        | react/no-render-return-value                                                                                                    |
| correctness | noSelfAssign                             | covered        | no-self-assign                                                                                                                  |
| correctness | noSetterReturn                           | covered-by-tsc | typescript-eslint/eslint-recommended disables the core rule because TypeScript covers it                                        |
| correctness | noStringCaseMismatch                     | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| correctness | noSwitchDeclarations                     | covered        | no-case-declarations                                                                                                            |
| correctness | noUnreachable                            | covered-by-tsc | typescript-eslint/eslint-recommended disables the core rule because TypeScript covers it                                        |
| correctness | noUnreachableSuper                       | covered-by-tsc | typescript-eslint/eslint-recommended disables the core rule because TypeScript covers it                                        |
| correctness | noUnsafeFinally                          | covered        | no-unsafe-finally                                                                                                               |
| correctness | noUnsafeOptionalChaining                 | covered        | no-unsafe-optional-chaining                                                                                                     |
| correctness | noUnusedFunctionParameters               | covered        | @typescript-eslint/no-unused-vars                                                                                               |
| correctness | noUnusedImports                          | covered        | @typescript-eslint/no-unused-vars                                                                                               |
| correctness | noUnusedLabels                           | covered        | no-unused-labels                                                                                                                |
| correctness | noUnusedPrivateClassMembers              | covered        | no-unused-private-class-members                                                                                                 |
| correctness | noUnusedVariables                        | covered        | @typescript-eslint/no-unused-vars                                                                                               |
| correctness | noVoidElementsWithChildren               | covered        | react/void-dom-elements-no-children                                                                                             |
| correctness | noVoidTypeReturn                         | dropped        | TypeScript accepts `return undefined` in an explicit void function, so it does not cover Biome's broader prohibition            |
| correctness | useExhaustiveDependencies                | covered        | react-hooks/exhaustive-deps                                                                                                     |
| correctness | useHookAtTopLevel                        | covered        | react-hooks/rules-of-hooks                                                                                                      |
| correctness | useIsNan                                 | covered        | use-isnan                                                                                                                       |
| correctness | useJsxKeyInIterable                      | covered        | react/jsx-key                                                                                                                   |
| correctness | useParseIntRadix                         | covered        | radix                                                                                                                           |
| correctness | useReactAsyncServerFunction              | dropped        | No enabled equivalent in the computed source configuration                                                                      |
| correctness | useValidForDirection                     | covered        | for-direction                                                                                                                   |
| correctness | useValidTypeof                           | covered        | valid-typeof                                                                                                                    |
| correctness | useYield                                 | covered        | require-yield                                                                                                                   |
| performance | noAccumulatingSpread                     | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| performance | noDynamicNamespaceImportAccess           | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| performance | useDomNodeTextContent                    | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| security    | noBlankTarget                            | covered        | react/jsx-no-target-blank                                                                                                       |
| security    | noDangerouslySetInnerHtml                | covered        | react/no-danger                                                                                                                 |
| security    | noDangerouslySetInnerHtmlWithChildren    | covered        | react/no-danger-with-children                                                                                                   |
| security    | noGlobalEval                             | covered        | no-eval                                                                                                                         |
| security    | noScriptUrl                              | covered        | no-script-url, react/jsx-no-script-url                                                                                          |
| style       | useArrayLiterals                         | covered        | @typescript-eslint/no-array-constructor                                                                                         |
| style       | useConst                                 | covered        | prefer-const                                                                                                                    |
| style       | useExponentiationOperator                | covered        | prefer-exponentiation-operator                                                                                                  |
| style       | useExportType                            | dropped        | @typescript-eslint/consistent-type-exports requires type information; recipe v2 uses the untyped workspace-kit configuration    |
| style       | useImportType                            | covered        | @typescript-eslint/consistent-type-imports                                                                                      |
| style       | useLiteralEnumMembers                    | covered        | @typescript-eslint/prefer-literal-enum-member                                                                                   |
| style       | useNodejsImportProtocol                  | dropped        | `import-x/no-nodejs-modules` forbids built-ins rather than requiring the `node:` prefix; no equivalent enabled                  |
| style       | useShorthandFunctionType                 | covered        | @typescript-eslint/prefer-function-type                                                                                         |
| style       | useTemplate                              | covered        | prefer-template                                                                                                                 |
| suspicious  | noApproximativeNumericConstant           | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| suspicious  | noArrayIndexKey                          | covered        | react/no-array-index-key                                                                                                        |
| suspicious  | noAssignInExpressions                    | covered        | no-cond-assign                                                                                                                  |
| suspicious  | noAsyncPromiseExecutor                   | covered        | no-async-promise-executor                                                                                                       |
| suspicious  | noCatchAssign                            | covered        | no-ex-assign                                                                                                                    |
| suspicious  | noClassAssign                            | covered-by-tsc | typescript-eslint/eslint-recommended disables the core rule because TypeScript covers it                                        |
| suspicious  | noCommentText                            | covered        | react/jsx-no-comment-textnodes                                                                                                  |
| suspicious  | noCompareNegZero                         | covered        | no-compare-neg-zero                                                                                                             |
| suspicious  | noConfusingLabels                        | covered        | no-labels                                                                                                                       |
| suspicious  | noConfusingVoidType                      | covered        | @typescript-eslint/no-invalid-void-type                                                                                         |
| suspicious  | noConstEnum                              | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| suspicious  | noControlCharactersInRegex               | covered        | no-control-regex                                                                                                                |
| suspicious  | noDebugger                               | covered        | no-debugger                                                                                                                     |
| suspicious  | noDocumentCookie                         | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| suspicious  | noDoubleEquals                           | covered        | eqeqeq                                                                                                                          |
| suspicious  | noDuplicateCase                          | covered        | no-duplicate-case                                                                                                               |
| suspicious  | noDuplicateClassMembers                  | covered-by-tsc | typescript-eslint/eslint-recommended disables the core rule because TypeScript covers it                                        |
| suspicious  | noDuplicateElseIf                        | covered        | no-dupe-else-if                                                                                                                 |
| suspicious  | noDuplicateEnumValues                    | covered        | @typescript-eslint/no-duplicate-enum-values                                                                                     |
| suspicious  | noDuplicateJsxProps                      | covered        | react/jsx-no-duplicate-props                                                                                                    |
| suspicious  | noDuplicateObjectKeys                    | covered-by-tsc | typescript-eslint/eslint-recommended disables the core rule because TypeScript covers it                                        |
| suspicious  | noDuplicateParameters                    | covered-by-tsc | typescript-eslint/eslint-recommended disables the core rule because TypeScript covers it                                        |
| suspicious  | noEmptyInterface                         | covered        | @typescript-eslint/no-empty-object-type                                                                                         |
| suspicious  | noExplicitAny                            | covered        | @typescript-eslint/no-explicit-any                                                                                              |
| suspicious  | noExtraNonNullAssertion                  | covered        | @typescript-eslint/no-extra-non-null-assertion                                                                                  |
| suspicious  | noFallthroughSwitchClause                | covered        | no-fallthrough                                                                                                                  |
| suspicious  | noFunctionAssign                         | covered-by-tsc | typescript-eslint/eslint-recommended disables the core rule because TypeScript covers it                                        |
| suspicious  | noGlobalAssign                           | covered        | no-global-assign                                                                                                                |
| suspicious  | noGlobalIsFinite                         | covered        | no-restricted-globals                                                                                                           |
| suspicious  | noGlobalIsNan                            | covered        | use-isnan                                                                                                                       |
| suspicious  | noImplicitAnyLet                         | covered-by-tsc | tsconfig strict:true includes noImplicitAny                                                                                     |
| suspicious  | noImportAssign                           | covered-by-tsc | typescript-eslint/eslint-recommended disables the core rule because TypeScript covers it                                        |
| suspicious  | noIrregularWhitespace                    | covered        | no-irregular-whitespace                                                                                                         |
| suspicious  | noLabelVar                               | covered        | no-label-var                                                                                                                    |
| suspicious  | noMisleadingCharacterClass               | covered        | no-misleading-character-class                                                                                                   |
| suspicious  | noMisleadingInstantiator                 | covered        | @typescript-eslint/no-misused-new                                                                                               |
| suspicious  | noMisrefactoredShorthandAssign           | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| suspicious  | noNonNullAssertedOptionalChain           | covered        | @typescript-eslint/no-non-null-asserted-optional-chain                                                                          |
| suspicious  | noOctalEscape                            | covered        | no-octal-escape                                                                                                                 |
| suspicious  | noProto                                  | covered        | no-proto                                                                                                                        |
| suspicious  | noPrototypeBuiltins                      | covered        | no-prototype-builtins                                                                                                           |
| suspicious  | noReactStringRefs                        | covered        | react/no-string-refs                                                                                                            |
| suspicious  | noRedeclare                              | covered-by-tsc | typescript-eslint/eslint-recommended disables the core rule because TypeScript covers it                                        |
| suspicious  | noRedundantUseStrict                     | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| suspicious  | noSelfCompare                            | covered        | no-self-compare                                                                                                                 |
| suspicious  | noShadowRestrictedNames                  | covered        | no-shadow-restricted-names                                                                                                      |
| suspicious  | noSparseArray                            | covered        | no-sparse-arrays                                                                                                                |
| suspicious  | noSuspiciousSemicolonInJsx               | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| suspicious  | noTemplateCurlyInString                  | covered        | no-template-curly-in-string                                                                                                     |
| suspicious  | noThenProperty                           | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| suspicious  | noTsIgnore                               | covered        | @typescript-eslint/ban-ts-comment                                                                                               |
| suspicious  | noUnsafeDeclarationMerging               | covered        | @typescript-eslint/no-unsafe-declaration-merging                                                                                |
| suspicious  | noUnsafeNegation                         | covered-by-tsc | typescript-eslint/eslint-recommended disables the core rule because TypeScript covers it                                        |
| suspicious  | noUselessEscapeInString                  | covered        | no-useless-escape                                                                                                               |
| suspicious  | noUselessRegexBackrefs                   | covered        | no-useless-backreference                                                                                                        |
| suspicious  | noWith                                   | covered-by-tsc | typescript-eslint/eslint-recommended disables the core rule because TypeScript covers it                                        |
| suspicious  | useAdjacentOverloadSignatures            | covered        | @typescript-eslint/adjacent-overload-signatures                                                                                 |
| suspicious  | useDefaultSwitchClauseLast               | covered        | default-case-last                                                                                                               |
| suspicious  | useGetterReturn                          | covered-by-tsc | typescript-eslint/eslint-recommended disables the core rule because TypeScript covers it                                        |
| suspicious  | useGoogleFontDisplay                     | dropped        | No enabled equivalent in the computed source configuration                                                                      |
| suspicious  | useIsArray                               | dropped        | No equivalent rule in the approved ESLint toolchain                                                                             |
| suspicious  | useIterableCallbackReturn                | covered        | array-callback-return                                                                                                           |
| suspicious  | useNamespaceKeyword                      | covered        | @typescript-eslint/prefer-namespace-keyword                                                                                     |

## Dropped rules

- `a11y/noSvgWithoutTitle`: No equivalent rule in the approved ESLint toolchain.
- `complexity/noEmptyTypeParameters`: No equivalent rule in the approved ESLint toolchain.
- `complexity/noFlatMapIdentity`: No equivalent rule in the approved ESLint toolchain.
- `complexity/noThisInStatic`: No equivalent rule in the approved ESLint toolchain.
- `complexity/noUselessContinue`: No equivalent rule in the approved ESLint toolchain.
- `complexity/noUselessStringRaw`: No equivalent rule in the approved ESLint toolchain.
- `complexity/noUselessSwitchCase`: No equivalent rule in the approved ESLint toolchain.
- `complexity/useDateNow`: No equivalent rule in the approved ESLint toolchain.
- `complexity/useFlatMap`: No equivalent rule in the approved ESLint toolchain.
- `complexity/useIndexOf`: No equivalent rule in the approved ESLint toolchain.
- `complexity/useMathMinMax`: No equivalent rule in the approved ESLint toolchain.
- `complexity/useOptionalChain`: @typescript-eslint/prefer-optional-chain requires type information; recipe v2 uses the untyped workspace-kit configuration.
- `complexity/useSimpleNumberKeys`: No equivalent rule in the approved ESLint toolchain.
- `correctness/noConstantMathMinMaxClamp`: No equivalent rule in the approved ESLint toolchain.
- `correctness/noStringCaseMismatch`: No equivalent rule in the approved ESLint toolchain.
- `correctness/noVoidTypeReturn`: TypeScript accepts `return undefined` in an explicit void function, so it does not cover Biome's broader prohibition; this remains a gap.
- `correctness/useReactAsyncServerFunction`: No enabled equivalent in the computed source configuration.
- `performance/noAccumulatingSpread`: No equivalent rule in the approved ESLint toolchain.
- `performance/noDynamicNamespaceImportAccess`: No equivalent rule in the approved ESLint toolchain.
- `performance/useDomNodeTextContent`: No equivalent rule in the approved ESLint toolchain.
- `style/useExportType`: @typescript-eslint/consistent-type-exports requires type information; recipe v2 uses the untyped workspace-kit configuration.
- `style/useNodejsImportProtocol`: `import-x/no-nodejs-modules` forbids built-in modules rather than requiring the `node:` prefix, so it is not an equivalent; this remains a gap.
- `suspicious/noApproximativeNumericConstant`: No equivalent rule in the approved ESLint toolchain.
- `suspicious/noConstEnum`: No equivalent rule in the approved ESLint toolchain.
- `suspicious/noDocumentCookie`: No equivalent rule in the approved ESLint toolchain.
- `suspicious/noMisrefactoredShorthandAssign`: No equivalent rule in the approved ESLint toolchain.
- `suspicious/noRedundantUseStrict`: No equivalent rule in the approved ESLint toolchain.
- `suspicious/noSuspiciousSemicolonInJsx`: No equivalent rule in the approved ESLint toolchain.
- `suspicious/noThenProperty`: No equivalent rule in the approved ESLint toolchain.
- `suspicious/useGoogleFontDisplay`: No enabled equivalent in the computed source configuration.
- `suspicious/useIsArray`: No equivalent rule in the approved ESLint toolchain.
