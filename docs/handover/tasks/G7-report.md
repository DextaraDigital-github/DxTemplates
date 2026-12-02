# G7 Report: Lock active template once per section

## Summary
Updated both section editor components (`templateContentDetails` and `templateTableDetails`) so `renderedCallback` locks a previously active template once per `(documenttemplaterecord.Id, sectionrecordid, selectedObjectName)` key instead of calling `handleActivateTemplate` on every render.

## Changes
1. **Tests added first**:
   - [templateContentDetails.test.js](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g7/force-app/main/default/lwc/templateContentDetails/__tests__/templateContentDetails.test.js#L705-L772)
   - [templateTableDetails.test.js](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g7/force-app/main/default/lwc/templateTableDetails/__tests__/templateTableDetails.test.js#L766-L835)
   - Covered:
     - Previously active template locks on first render (fields/buttons disabled) and does not re-run `handleRuleWrapperMaking` / `getSObjectListFiltering` across 5 subsequent re-renders.
     - Changing `sectionrecordid` on the same editor instance locks again once.
     - `DxCPQ__Previously_Active__c: false` does not lock; becoming `true` later locks once.

2. **Component fixes**:
   - [templateContentDetails.js](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g7/force-app/main/default/lwc/templateContentDetails/templateContentDetails.js#L76-L77) and [`renderedCallback`](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g7/force-app/main/default/lwc/templateContentDetails/templateContentDetails.js#L148-L166)
   - [templateTableDetails.js](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g7/force-app/main/default/lwc/templateTableDetails/templateTableDetails.js#L139-L163) and [`lockedFor`](file:///C:/Users/Dell/OneDrive%20-%20DEXTARA%20DIGITAL%20PRIVATE%20LIMITED/Desktop/VS/DXTemplates-g7/force-app/main/default/lwc/templateTableDetails/templateTableDetails.js#L204-L205)
   - Added private `lockedFor = null` field.
   - In `renderedCallback`, when `this.documenttemplaterecord && this.documenttemplaterecord.DxCPQ__Previously_Active__c == true`, computes `lockKey = \`${this.documenttemplaterecord.Id}|${this.sectionrecordid}|${this.selectedObjectName}\``, sets `this.lockedFor = lockKey` before calling `this.handleActivateTemplate(true, this.selectedObjectName)`, and skips the call when `this.lockedFor === lockKey`. Resets `this.lockedFor = null` when not previously active.
   - Left `handleActivateTemplate`, `@api` surface, events, and the rest of `renderedCallback` unchanged.

## Verification
Commands were not executed (edit-only mode). Ready for Jest (`npx jest force-app/main/default/lwc/templateContentDetails force-app/main/default/lwc/templateTableDetails`), ESLint, deploy, and browser verification.
