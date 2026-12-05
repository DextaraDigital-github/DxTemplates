# Canvas translations test log

## Scope

The canvas translation editor loads and saves a template's `Translator__c` rows by language. The canvas can select a language for the live preview and generated PDF preview. The selected language is passed to the canvas Apex preview methods, which apply the matching template translations before the existing merge operation. The ordinary runtime PDF path is unchanged and continues to use `LanguageTranslatorClass` and its `en_US` fallback.

## Results

| Check | Result |
|---|---|
| Full Jest suite | Pass: 43 suites, 659 tests. |
| Canvas LWC ESLint (`ESLINT_USE_FLAT_CONFIG=false npx eslint "canvas/**/lwc/**"`) | Pass. |
| Canvas deployment to `dxtemplates-canvas-30d` | Pass. The controller and Apex test class were also deployed directly to refresh the packaged class bodies. |
| Deployed `DxcCanvasController_Test` | Pass: 29 tests. Includes scoped translation access and selected-language preview coverage. |
| Real PDF preview, selected French | Pass. The rendered PDF contains `Bonjour - ZZ PDF`. |
| Real PDF through the runtime language fallback | Pass. The rendered PDF contains `Hello - ZZ PDF`. |

For the real-PDF check, an isolated inactive `ZZ Translation Test` template, Account, section, two `Translator__c` rows, and two preview documents were created. Each document was rendered in a separate Apex transaction, downloaded as a PDF, and checked for a valid PDF signature and the expected text in its decompressed content stream. Only these test records and their two temporary PDF attachments were deleted afterward.

## Language behavior and known configuration

- The canvas preview language is an explicit override and can differ from the record's configured runtime language.
- Runtime generation still uses the record language resolved by `LanguageTranslatorClass`; a missing or blank language continues to fall back to `en_US`. The PDF checks confirmed both the explicit French canvas preview and this existing English fallback.
- **RL-3 remains open:** the `Account_Language_Field` custom metadata points to `DxCPQ__Document_Language__c`, which is absent in this org/package source. The lookup therefore falls back as before. No org metadata, security settings, or fields were changed.
- **RL-4 remains open:** when the record has no language, runtime continues to select `en_US`; it does not switch to the generating user's language. This behavior was preserved.
