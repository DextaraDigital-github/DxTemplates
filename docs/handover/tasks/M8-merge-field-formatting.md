# M8: merge fields print like a professional document (currency, number, percent, date, date-time, yes/no)

Owner goal: "make this an awesome end product". Found in `docs/testing/merge-fields-test-log.md` (MF7, MF8, MF9, MP4, MN1): `{!Account.AnnualRevenue}` prints `125000000`, `{!Account.CreatedDate}` prints `2026-12-01T18:25:09.000+0000`, `{!Opportunity.CloseDate}` prints `2027-01-01`. A contract with these values looks broken.

## Facts (read the code to confirm)
- `force-app/main/default/classes/MergeFieldsClass.cls`: the record is queried with SOQL, then `JSON.deserializeUntyped(JSON.serialize(record))` gives a map of raw JSON values; every value is turned into text with `String.valueOf(...)`. The type of the field is lost. The replacement loop exists in **three** places: `mergefieldsMethod`, `mergefieldsMethodMultiple`, `mergefieldsMethodMultiplePdf` (look for them; also check `DxcCanvasLayoutController.renderPreview` and anything else that merges `{!...}` tokens, e.g. headers, footers, pins and text blocks in `DisplayPDFController`, and tell me which paths merge).
- Paths can go through relationships (`{!Opportunity.Account.Parent.Name}`, custom `__r`). The value of the last segment decides the format.
- Translations (`Translator__c`) replace a value before output (`nameTransValueMap`): keep that working on the **raw** value, format only when no translation matched.
- Locale: use the **language/locale of the running user** (`UserInfo.getLocale()`) because `Decimal.format()`, `Date.format()` and `Datetime.format()` already follow it. Do not invent a second locale system (translations by document language are a separate open item, RL-3/RL-4).

## Work
1. **One shared formatter** `force-app/main/default/classes/MergeValueFormatter.cls` (`with sharing`, small, documented): `public static String format(Schema.DescribeFieldResult field, Object rawValue, SObject currencyHolder)` plus a helper that finds the `DescribeFieldResult` for a path starting at the main object (`describePath(String objectApiName, String path)`: walk relationship names through `getRelationshipName()` and `getReferenceTo()`, first referenced type when polymorphic, returns null if not found; cache the describe results in a static map). Rules by `DisplayType`:
   - CURRENCY: thousands separators and the field's scale (usually 2) using `Decimal.setScale(...).format()`; prefix the currency symbol of the record (`CurrencyIsoCode` when multi-currency is on and present on the record, else `UserInfo.getDefaultCurrency()`): symbols for USD `$`, EUR `€`, GBP `£`, INR `₹`, JPY `¥`, else the ISO code and a space (`CHF 1,000.00`).
   - DOUBLE / INTEGER / LONG: thousands separators and the field scale (no trailing zeros added when scale is 0).
   - PERCENT: the number with its scale and a `%` sign.
   - DATE: `Date.format()` (locale of the user).
   - DATETIME: `Datetime.format()` (locale and time zone of the user), the raw ISO text from JSON must first be parsed (`(Datetime) JSON.deserialize('"..."', Datetime.class)`).
   - TIME: hh:mm.
   - BOOLEAN: `Yes` / `No`.
   - PICKLIST / MULTIPICKLIST: the **label** of the value(s) (join multi values with `, `).
   - Everything else (text, id, lookup name, email, phone, url, textarea): unchanged (as today). Null and unknown: empty string.
   - The formatted text is HTML-safe (escape `&`, `<`, `>` for text values only where the old code did not already; keep today's behaviour for plain text).
2. **Use it in all three merge methods** (and any other path found): replace the repeated `String.valueOf(...)` of a field value by `format(...)` **after** the translation lookup failed. Collapse the three copies into one private helper in `MergeFieldsClass` if it can be done safely; if not, apply the formatter at the same point in each and say why in the report.
3. **Case-insensitive object names and blanks**: `{!account.name}` and `{! Account.Name }` (spaces inside the braces) resolve like `{!Account.Name}`. Normalise the object part of the token to the real object API name before the field lookup (field names are already case-insensitive in SOQL). Unknown fields stay as literal text as today (do not change that now).
4. Keep every existing behaviour and test green (`MergeFieldsLanguage_Test`, `PlaceholderMerge_Test`, `DisplayPDFController_Test`, canvas tests). Namespace: the org uses `DxCPQ__` prefixes in fields: never hard-code them in the new class; use describe.

## Tests first (Apex, `MergeValueFormatter_Test.cls` and additions to the existing merge tests)
Cover: currency (amount with and without decimals, large number, negative), number with scale, percent, date, datetime (a known GMT value converted to the running user's time zone: use `System.runAs` with a user whose `TimeZoneSidKey` is set, and compare to `Datetime.format()`), boolean, picklist label, multi picklist, null, unknown path, relationship path (`Owner.Name` text unchanged, a currency or date on a parent), translation match wins over formatting, lowercase object name, spaces inside braces, `&` in a text value. Use standard objects only (Account `AnnualRevenue`, `NumberOfEmployees`, Opportunity `Amount`, `Probability` (percent), `CloseDate`, `CreatedDate`, Contact `Birthdate`, Account `Industry` picklist). No `SeeAllData`.

## How we work
You cannot run commands: write code and tests (tests first), do not deploy, do not commit. Claude deploys (reading the result), runs the Apex tests in the dev org and compares the real PDF. Leave changes in the working tree and write `docs/handover/tasks/M8-report.md` (which merge paths exist, what you changed in each, open points), then stop. Apex rules: no SOQL or DML in loops, `with sharing`, bulk safe, document every method.
