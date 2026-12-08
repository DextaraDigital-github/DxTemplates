# Experience Cloud (community) test log, 2026-12-08

Scope: a portal user generating a PDF from a record page of a real site. The template designers are admin tools and were not tested on a site.

## Set-up (reusable)

Org `dxtemplates-community-30d` (scratch, from `config/community-scratch-def.json`, expires 2027-01-07). Site "ZZ Portal" (Build Your Own, Aura), path `/zzportal`.

1. Deploy `force-app` and `canvas`; import templates.
2. `sf community create -n "ZZ Portal" -t "Build Your Own" -p zzportal`.
3. Give the admin a role. Create a **custom** profile on the Customer Community Plus licence (the standard portal profiles need a security setting that was not changed).
4. Contact on an account, user from that contact (no password), permission set **Dx_Template_Portal_Access**.
5. Add the profile to the site members and set the site Live (Network metadata; the email templates it names must exist).
6. Put `DxCPQ:dxtemplateSelectorCmp` on the record page (Experience Builder, or `views/recordDetail.json`), publish.
7. Share the templates and their rules with the user (external sharing is Private).
8. Log in with "Log in to Experience as User" on the contact.

## Results

| # | Test | Result |
|---|---|---|
| S1 | Give the portal user the app's permission sets | FAIL: both contain View All / Modify All, which external licences forbid. Fixed with a new set `Dx_Template_Portal_Access` |
| S2 | Put the PDF Generator on a site page | FAIL: the component had no Experience Builder target. Fixed |
| S3 | Search for a template on the record page | FAIL: the page leaves the object name empty, so no template matched. Fixed |
| S4 | Generate PDF, Preview PDF | Pass. The download link works on the site domain |
| S5 | Merge fields, tables, related contacts | Pass. Only records the user may see are printed |
| S6 | Pinned pictures | FAIL: the files are private to the uploader. Pass after sharing them with the template by hand. Now done automatically on activation (decision 1) |
| S7 | Text and image watermark | FAIL: loaded from the org's internal address. Fixed (relative address) and retested: prints for the portal user (with the sharing of S6) and in internal automation |
| S8 | Save as Attachment | FAIL: "insufficient access rights on cross-reference id". The user can read but not edit the account (open item) |
| S9 | Template whose tables read Opportunities (not visible to this licence) | FAIL: raw `{!Opportunity.Name}` codes printed, charts missing. Fixed and retested: no codes; the repeating row and the chart are left out |
| S10 | Message after a failed save | Was titled "Success". Fixed |

Not tested: Customer Community (high volume) licence, guest users, LWR sites, charts with data a portal user can read, emailing, the Blob.toPdf engine.

## What a customer has to configure

- Permission set `Dx_Template_Portal_Access`.
- Sharing of the templates, rules, clauses and translations with portal users (external default is Private).
- The PDF Generator component on the record pages.

## Decisions (owner, 2026-12-08)

1. **Pictures for portal users: built, now an open item (owner wants to discuss it before release).** Activating a template links each picture it prints to the template, visible to all users (`TemplatePictureSharing`, trigger `DocumentTemplateActivation`). Only image files the activating user can already see are linked. Checked with the portal user: no access to a new private picture before activation, access after it.
   - Templates that were already active before this change need to be deactivated and activated once.
   - The same applies after changing a picture in a clause or translation of an active template.
2. **Saving the PDF: open item, needs more discussion** (see docs/roadmap/product-backlog.md).

Final run after the fixes: Apex 317 of 317, component tests 668 of 668.
