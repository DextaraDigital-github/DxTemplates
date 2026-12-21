public with sharing class DxcCopySectionController {
    public static final Integer MAX_SECTIONS_PER_COPY = 25;
    private static final Integer MAX_SECTION_NAME_LENGTH = 80;
    private static final String TOKEN_HMAC_CONTEXT = 'DxcCopySectionControllerV1';

    private static final String GROUP_BODY = 'body';
    private static final String GROUP_HEADER_FOOTER = 'header-footer';
    private static final String GROUP_PINNED = 'pinned';

    private static final String STATUS_READY = 'READY';
    private static final String STATUS_ATTENTION = 'ATTENTION';
    private static final String STATUS_BLOCKED = 'BLOCKED';

    private static final Pattern TABLE_EMBED_PATTERN = Pattern.compile('##([^#\\r\\n]+)##');
    private static final Pattern MERGE_FIELD_PATTERN = Pattern.compile('\\{\\!([A-Za-z0-9_]+)\\.([A-Za-z0-9_.]+)\\}');
    private static final Pattern CUSTOM_TOKEN_PATTERN = Pattern.compile('%%([A-Za-z0-9_.]+)%%');
    private static final Pattern TRANSLATION_TOKEN_PATTERN = Pattern.compile('(?:<<|&lt;&lt;)([^<>\\r\\n]+?)(?:>>|&gt;&gt;)');

    // ==================== Typed AuraEnabled Wrappers ====================

    public class TemplateSummary {
        @AuraEnabled public Id id { get; set; }
        @AuraEnabled public String name { get; set; }
        @AuraEnabled public String relatedTo { get; set; }
        @AuraEnabled public Decimal versionNumber { get; set; }
        @AuraEnabled public Boolean active { get; set; }
        @AuraEnabled public Boolean previouslyActive { get; set; }
        @AuraEnabled public Boolean locked { get; set; }
        @AuraEnabled public Boolean canBeSource { get; set; }
        @AuraEnabled public Boolean canBeTarget { get; set; }
        @AuraEnabled public Id parentTemplateId { get; set; }
        @AuraEnabled public String classId { get; set; }
        @AuraEnabled public String flowId { get; set; }
        @AuraEnabled public String currencySettings { get; set; }
        @AuraEnabled public String pageSize { get; set; }
        @AuraEnabled public String pageOrientation { get; set; }
        @AuraEnabled public Integer sectionCount { get; set; }

        public TemplateSummary() {}
    }

    public class SectionPickItem {
        @AuraEnabled public Id id { get; set; }
        @AuraEnabled public String name { get; set; }
        @AuraEnabled public String type { get; set; }
        @AuraEnabled public String sectionGroup { get; set; }
        @AuraEnabled public String pinAttach { get; set; }
        @AuraEnabled public String previewHtml { get; set; }
        @AuraEnabled public Boolean hasRule { get; set; }
        @AuraEnabled public Decimal sequence { get; set; }
        @AuraEnabled public Integer attachedPinCount { get; set; }
        @AuraEnabled public Id clauseId { get; set; }
        @AuraEnabled public String clauseName { get; set; }

        public SectionPickItem() {
            this.attachedPinCount = 0;
        }
    }

    public class CopyOptions {
        @AuraEnabled public Boolean copyTranslations { get; set; }
        @AuraEnabled public Boolean acknowledged { get; set; }
        @AuraEnabled public Boolean replaceHeader { get; set; }
        @AuraEnabled public Boolean replaceFooter { get; set; }

        public CopyOptions() {
            this.copyTranslations = true;
            this.acknowledged = false;
            this.replaceHeader = false;
            this.replaceFooter = false;
        }
    }

    public class SectionCheckResult {
        @AuraEnabled public Id sectionId { get; set; }
        @AuraEnabled public String name { get; set; }
        @AuraEnabled public String type { get; set; }
        @AuraEnabled public String sectionGroup { get; set; }
        @AuraEnabled public String pinAttach { get; set; }
        @AuraEnabled public String status { get; set; }
        @AuraEnabled public Boolean willCopy { get; set; }
        @AuraEnabled public Boolean autoIncluded { get; set; }
        @AuraEnabled public String autoIncludedReason { get; set; }
        @AuraEnabled public String newName { get; set; }
        @AuraEnabled public Boolean renamed { get; set; }
        @AuraEnabled public Integer attachedPinCount { get; set; }
        @AuraEnabled public Boolean hasRule { get; set; }
        @AuraEnabled public Boolean ruleSkipped { get; set; }
        @AuraEnabled public Boolean hardBlocked { get; set; }
        @AuraEnabled public Boolean requiresAcknowledgement { get; set; }
        @AuraEnabled public List<String> messages { get; set; }
        @AuraEnabled public List<String> mergeFields { get; set; }

        public SectionCheckResult() {
            this.messages = new List<String>();
            this.mergeFields = new List<String>();
            this.attachedPinCount = 0;
            this.autoIncluded = false;
            this.renamed = false;
            this.hasRule = false;
            this.ruleSkipped = false;
            this.hardBlocked = false;
            this.requiresAcknowledgement = false;
            this.willCopy = true;
            this.status = STATUS_READY;
        }
    }

    public class CheckResult {
        @AuraEnabled public Id sourceTemplateId { get; set; }
        @AuraEnabled public Id targetTemplateId { get; set; }
        @AuraEnabled public String sourceTemplateName { get; set; }
        @AuraEnabled public String targetTemplateName { get; set; }
        @AuraEnabled public String sourceRelatedTo { get; set; }
        @AuraEnabled public String targetRelatedTo { get; set; }
        @AuraEnabled public Boolean crossObject { get; set; }
        @AuraEnabled public Boolean canCopy { get; set; }
        @AuraEnabled public Boolean canCopyIfAcknowledged { get; set; }
        @AuraEnabled public Boolean requiresAcknowledgement { get; set; }
        @AuraEnabled public Integer totalSectionCount { get; set; }
        @AuraEnabled public Integer translationsToAddCount { get; set; }
        @AuraEnabled public List<String> templateWarnings { get; set; }
        @AuraEnabled public List<String> translationConflicts { get; set; }
        @AuraEnabled public List<SectionCheckResult> sections { get; set; }

        public CheckResult() {
            this.crossObject = false;
            this.canCopy = false;
            this.canCopyIfAcknowledged = false;
            this.requiresAcknowledgement = false;
            this.totalSectionCount = 0;
            this.translationsToAddCount = 0;
            this.templateWarnings = new List<String>();
            this.translationConflicts = new List<String>();
            this.sections = new List<SectionCheckResult>();
        }
    }

    public class CopyResult {
        @AuraEnabled public Id sourceTemplateId { get; set; }
        @AuraEnabled public Id targetTemplateId { get; set; }
        @AuraEnabled public List<Id> createdSectionIds { get; set; }
        @AuraEnabled public List<Id> createdPinIds { get; set; }
        @AuraEnabled public List<Id> createdRuleIds { get; set; }
        @AuraEnabled public List<Id> createdTranslationIds { get; set; }
        @AuraEnabled public Id replacedHeaderId { get; set; }
        @AuraEnabled public Id replacedFooterId { get; set; }
        @AuraEnabled public Map<String, String> renamedTables { get; set; }
        @AuraEnabled public List<String> warnings { get; set; }
        @AuraEnabled public List<String> translationConflicts { get; set; }
        @AuraEnabled public List<SectionCheckResult> sections { get; set; }
        @AuraEnabled public String undoToken { get; set; }

        public CopyResult() {
            this.createdSectionIds = new List<Id>();
            this.createdPinIds = new List<Id>();
            this.createdRuleIds = new List<Id>();
            this.createdTranslationIds = new List<Id>();
            this.renamedTables = new Map<String, String>();
            this.warnings = new List<String>();
            this.translationConflicts = new List<String>();
            this.sections = new List<SectionCheckResult>();
        }
    }

    public class UndoResult {
        @AuraEnabled public Id targetTemplateId { get; set; }
        @AuraEnabled public List<Id> deletedSectionIds { get; set; }
        @AuraEnabled public List<Id> deletedRuleIds { get; set; }
        @AuraEnabled public List<Id> deletedTranslationIds { get; set; }
        @AuraEnabled public Id restoredHeaderId { get; set; }
        @AuraEnabled public Id restoredFooterId { get; set; }
        @AuraEnabled public String message { get; set; }

        public UndoResult() {
            this.deletedSectionIds = new List<Id>();
            this.deletedRuleIds = new List<Id>();
            this.deletedTranslationIds = new List<Id>();
        }
    }

    public class DuplicateResult {
        @AuraEnabled public Id templateId { get; set; }
        @AuraEnabled public Id sourceSectionId { get; set; }
        @AuraEnabled public Id newSectionId { get; set; }
        @AuraEnabled public String newName { get; set; }
        @AuraEnabled public List<Id> createdSectionIds { get; set; }
        @AuraEnabled public List<Id> createdPinIds { get; set; }
        @AuraEnabled public List<Id> createdRuleIds { get; set; }
        @AuraEnabled public List<String> messages { get; set; }

        public DuplicateResult() {
            this.createdSectionIds = new List<Id>();
            this.createdPinIds = new List<Id>();
            this.createdRuleIds = new List<Id>();
            this.messages = new List<String>();
        }
    }

    // Internal planning structures

    private class OrderedSections {
        Document_Template_Section__c headerSection;
        Document_Template_Section__c footerSection;
        List<Document_Template_Section__c> allBodyOrdered = new List<Document_Template_Section__c>();
        List<Document_Template_Section__c> pickableSections = new List<Document_Template_Section__c>();
        Map<Id, List<Document_Template_Section__c>> attachedPinsByOwner = new Map<Id, List<Document_Template_Section__c>>();
        Set<Id> sectionAttachedPinIds = new Set<Id>();
        Map<Id, String> pinAttachById = new Map<Id, String>();
        Map<Id, String> groupById = new Map<Id, String>();
        Map<String, Document_Template_Section__c> tablesByName = new Map<String, Document_Template_Section__c>();
    }

    private class PlannedUnit {
        Document_Template_Section__c section;
        List<Document_Template_Section__c> attachedPins = new List<Document_Template_Section__c>();
        SectionCheckResult checkItem = new SectionCheckResult();
        Boolean isHeader = false;
        Boolean isFooter = false;
        Boolean isPagePin = false;
        Boolean replaceExistingBand = false;
        Document_Template_Section__c targetBandToReplace;
    }

    private class TranslationPlan {
        List<Translator__c> rowsToInsert = new List<Translator__c>();
        List<String> conflicts = new List<String>();
    }

    private class CopyAnalysis {
        Document_Template__c sourceTemplate;
        Document_Template__c targetTemplate;
        OrderedSections sourceOrdered;
        OrderedSections targetOrdered;
        CheckResult checkResult = new CheckResult();
        List<PlannedUnit> units = new List<PlannedUnit>();
        Map<String, String> tableRenameMap = new Map<String, String>();
        TranslationPlan translationPlan = new TranslationPlan();
    }

    @TestVisible
    private class UndoSectionRecord {
        @TestVisible String id;
        @TestVisible String hash;
        @TestVisible Long lastModMs;
    }

    @TestVisible
    private class ReplacedBandSnapshot {
        @TestVisible String id;
        @TestVisible String bandType;
        @TestVisible String postHash;
        @TestVisible Long postLastModMs;
        @TestVisible String origName;
        @TestVisible String origContent;
        @TestVisible String origDetails;
        @TestVisible String origHeaderContent;
        @TestVisible Boolean origNewPage;
        @TestVisible Boolean origActive;
        @TestVisible Boolean origDisplayName;
        @TestVisible Boolean origEditable;
        @TestVisible String origChildObj;
        @TestVisible String origClauseId;
        @TestVisible String origLayout;
        @TestVisible String origRuleId;
        @TestVisible String origVisRuleId;
        @TestVisible Decimal origSeq;
    }

    @TestVisible
    private class UndoPayload {
        @TestVisible Integer v;
        @TestVisible String src;
        @TestVisible String tgt;
        @TestVisible String uid;
        @TestVisible String org;
        @TestVisible Long ts;
        @TestVisible List<UndoSectionRecord> secs;
        @TestVisible List<String> rules;
        @TestVisible List<String> trs;
        @TestVisible ReplacedBandSnapshot repHdr;
        @TestVisible ReplacedBandSnapshot repFtr;
    }

    // ==================== Public AuraEnabled API ====================

    /**
     * @description Lists templates usable as copy source or target. Locked templates
     *              (IsActive__c or Previously_Active__c) can be a source, never a target.
     */
    @AuraEnabled
    public static List<TemplateSummary> listTemplates() {
        try {
            List<Document_Template__c> templates = [
                SELECT Id, Name, Related_To_Type__c, Version_Number__c, IsActive__c,
                       Previously_Active__c, Parent_Template__c, ClassId__c, FlowId__c,
                       Currency_Settings__c, PDF_Page_Properties__c
                FROM Document_Template__c
                WITH USER_MODE
                ORDER BY Name ASC, Version_Number__c ASC, CreatedDate ASC
            ];

            Map<Id, Integer> countsByTemplate = new Map<Id, Integer>();
            for (AggregateResult agg : [
                SELECT Document_Template__c tmplId, COUNT(Id) cnt
                FROM Document_Template_Section__c
                WHERE Document_Template__c IN :templates
                WITH USER_MODE
                GROUP BY Document_Template__c
            ]) {
                countsByTemplate.put((Id) agg.get('tmplId'), (Integer) agg.get('cnt'));
            }

            List<TemplateSummary> result = new List<TemplateSummary>();
            for (Document_Template__c t : templates) {
                TemplateSummary item = new TemplateSummary();
                item.id = t.Id;
                item.name = t.Name;
                item.relatedTo = t.Related_To_Type__c;
                item.versionNumber = t.Version_Number__c;
                item.active = t.IsActive__c == true;
                item.previouslyActive = t.Previously_Active__c == true;
                item.locked = item.active || item.previouslyActive;
                item.canBeSource = true;
                item.canBeTarget = !item.locked;
                item.parentTemplateId = t.Parent_Template__c;
                item.classId = t.ClassId__c;
                item.flowId = t.FlowId__c;
                item.currencySettings = t.Currency_Settings__c;
                Map<String, String> setup = DisplayPDFController.resolvePageSetup(null, null, t.PDF_Page_Properties__c);
                item.pageSize = setup.get('size');
                item.pageOrientation = setup.get('orientation');
                item.sectionCount = countsByTemplate.containsKey(t.Id) ? countsByTemplate.get(t.Id) : 0;
                result.add(item);
            }
            return result;
        } catch (AuraHandledException ahe) {
            throw ahe;
        } catch (Exception ex) {
            throw handled(ex);
        }
    }

    /**
     * @description Lists sections of a template for picking in the copy modal.
     *              Section-attached pins are never listed independently; they ride with their owning body section.
     */
    @AuraEnabled
    public static List<SectionPickItem> listSections(Id templateId) {
        try {
            if (templateId == null) {
                throw handled('Source template ID is required.');
            }
            queryTemplateOrThrow(templateId, 'Template not found.');
            OrderedSections ordered = classifyTemplateSections(queryTemplateSections(templateId));

            List<SectionPickItem> items = new List<SectionPickItem>();
            for (Document_Template_Section__c sec : ordered.pickableSections) {
                SectionPickItem item = new SectionPickItem();
                item.id = sec.Id;
                item.name = sec.Name;
                item.type = sec.Type__c;
                item.sectionGroup = ordered.groupById.get(sec.Id);
                item.pinAttach = ordered.pinAttachById.get(sec.Id);
                item.sequence = sec.Sequence__c;
                item.clauseId = sec.Document_Clause__c;
                item.clauseName = sec.Document_Clause__r != null ? sec.Document_Clause__r.Name : null;

                List<Document_Template_Section__c> attached = ordered.attachedPinsByOwner.get(sec.Id);
                item.attachedPinCount = attached == null ? 0 : attached.size();

                Boolean hasOwnRule = sec.RuleId__c != null || sec.Section_Visibility_Rule__c != null;
                Boolean attachedHasRule = false;
                if (attached != null) {
                    for (Document_Template_Section__c pin : attached) {
                        if (pin.RuleId__c != null || pin.Section_Visibility_Rule__c != null) {
                            attachedHasRule = true;
                            break;
                        }
                    }
                }
                item.hasRule = hasOwnRule || attachedHasRule;
                item.previewHtml = buildPreviewHtml(sec, item.sectionGroup, item.pinAttach);
                items.add(item);
            }
            return items;
        } catch (AuraHandledException ahe) {
            throw ahe;
        } catch (Exception ex) {
            throw handled(ex);
        }
    }

    /**
     * @description Dry-run compatibility check between source and target templates.
     *              Performs no DML and uses the exact same analysis logic as copy().
     */
    @AuraEnabled
    public static CheckResult checkSections(Id sourceTemplateId, Id targetTemplateId, List<Id> sectionIds, String optionsJson) {
        return check(sourceTemplateId, targetTemplateId, sectionIds, parseOptions(optionsJson));
    }

    @AuraEnabled
    public static CopyResult copySections(Id sourceTemplateId, Id targetTemplateId, List<Id> sectionIds, Id insertAfterSectionId, String optionsJson) {
        return copy(sourceTemplateId, targetTemplateId, sectionIds, insertAfterSectionId, parseOptions(optionsJson));
    }

    private static CopyOptions parseOptions(String optionsJson) {
        if (String.isBlank(optionsJson)) {
            return new CopyOptions();
        }
        try {
            return (CopyOptions) JSON.deserialize(optionsJson, CopyOptions.class);
        } catch (JSONException ex) {
            throw handled('The copy options could not be read.');
        }
    }

    public static CheckResult check(Id sourceTemplateId, Id targetTemplateId, List<Id> sectionIds, CopyOptions options) {
        try {
            CopyAnalysis analysis = analyzeCopy(sourceTemplateId, targetTemplateId, sectionIds, normalizeOptions(options));
            return analysis.checkResult;
        } catch (AuraHandledException ahe) {
            throw ahe;
        } catch (Exception ex) {
            throw handled(ex);
        }
    }

    /**
     * @description Copies selected sections (plus auto-included ##Table## dependencies and section-attached pins)
     *              from sourceTemplateId to targetTemplateId under a Savepoint.
     */
    public static CopyResult copy(
        Id sourceTemplateId,
        Id targetTemplateId,
        List<Id> sectionIds,
        Id insertAfterSectionId,
        CopyOptions options
    ) {
        Savepoint sp = Database.setSavepoint();
        try {
            CopyOptions opts = normalizeOptions(options);
            CopyAnalysis analysis = analyzeCopy(sourceTemplateId, targetTemplateId, sectionIds, opts);

            if (!analysis.checkResult.canCopy) {
                String reason = buildBlockedCopyError(analysis.checkResult);
                throw handled(reason);
            }

            if (insertAfterSectionId != null) {
                validateInsertAfterSection(insertAfterSectionId, analysis.targetOrdered);
            }

            List<PlannedUnit> activeUnits = new List<PlannedUnit>();
            List<Document_Template_Section__c> sourceRecordsToCloneRulesFor = new List<Document_Template_Section__c>();
            for (PlannedUnit unit : analysis.units) {
                if (!unit.checkItem.willCopy) {
                    continue;
                }
                activeUnits.add(unit);
                if (!analysis.checkResult.crossObject) {
                    if (unit.section.RuleId__c != null || unit.section.Section_Visibility_Rule__c != null) {
                        sourceRecordsToCloneRulesFor.add(unit.section);
                    }
                    for (Document_Template_Section__c pin : unit.attachedPins) {
                        if (pin.RuleId__c != null || pin.Section_Visibility_Rule__c != null) {
                            sourceRecordsToCloneRulesFor.add(pin);
                        }
                    }
                }
            }

            Map<Id, Id> clonedRuleIdMap = new Map<Id, Id>();
            List<Id> createdRuleIds = new List<Id>();
            if (!analysis.checkResult.crossObject && !sourceRecordsToCloneRulesFor.isEmpty()) {
                clonedRuleIdMap = deepCloneRulesBulk(sourceRecordsToCloneRulesFor, createdRuleIds);
            }

            List<Document_Template_Section__c> bandsToReplace = new List<Document_Template_Section__c>();
            ReplacedBandSnapshot repHdrSnap = null;
            ReplacedBandSnapshot repFtrSnap = null;

            List<Document_Template_Section__c> createdPagePins = new List<Document_Template_Section__c>();
            List<Document_Template_Section__c> createdBodyWithAttachedPins = new List<Document_Template_Section__c>();
            List<Document_Template_Section__c> createdAttachedPins = new List<Document_Template_Section__c>();
            List<Document_Template_Section__c> createdStandaloneBands = new List<Document_Template_Section__c>();

            Id replacedHeaderId = null;
            Id replacedFooterId = null;
            Integer existingTargetBodyCount = analysis.targetOrdered.allBodyOrdered.size();

            for (PlannedUnit unit : activeUnits) {
                if (unit.replaceExistingBand && unit.targetBandToReplace != null) {
                    Document_Template_Section__c existingBand = unit.targetBandToReplace;
                    ReplacedBandSnapshot snap = capturePreReplaceSnapshot(existingBand, unit.isHeader ? 'Header' : 'Footer');
                    // only the Id: the queried record carries the parent template, which can never be written again
                    Document_Template_Section__c replacement = new Document_Template_Section__c(Id = existingBand.Id);
                    applyClonedFields(replacement, unit.section, existingBand.Name,
                        analysis.checkResult.crossObject, clonedRuleIdMap, analysis.tableRenameMap);
                    replacement.Sequence__c = unit.isHeader ? -1 : footerSequenceForTarget(existingBand, existingTargetBodyCount);
                    bandsToReplace.add(replacement);
                    if (unit.isHeader) {
                        repHdrSnap = snap;
                        replacedHeaderId = existingBand.Id;
                    } else {
                        repFtrSnap = snap;
                        replacedFooterId = existingBand.Id;
                    }
                    continue;
                }

                if (unit.isHeader || unit.isFooter) {
                    Document_Template_Section__c newBand = buildClonedSection(
                        unit.section,
                        analysis.targetTemplate.Id,
                        unit.checkItem.newName,
                        unit.isHeader ? -1 : Math.max(99, existingTargetBodyCount),
                        analysis.checkResult.crossObject,
                        clonedRuleIdMap,
                        analysis.tableRenameMap
                    );
                    createdStandaloneBands.add(newBand);
                    continue;
                }

                if (unit.isPagePin) {
                    Document_Template_Section__c newPin = buildClonedSection(
                        unit.section,
                        analysis.targetTemplate.Id,
                        unit.checkItem.newName,
                        0,
                        analysis.checkResult.crossObject,
                        clonedRuleIdMap,
                        analysis.tableRenameMap
                    );
                    createdPagePins.add(newPin);
                    continue;
                }

                // Regular flowing body section: its section-attached pins travel immediately before it
                for (Document_Template_Section__c srcPin : unit.attachedPins) {
                    Document_Template_Section__c clonedPin = buildClonedSection(
                        srcPin,
                        analysis.targetTemplate.Id,
                        unit.checkItem.newName + ' Pin', // fallback, overridden below
                        0,
                        analysis.checkResult.crossObject,
                        clonedRuleIdMap,
                        analysis.tableRenameMap
                    );
                    // Resolve attached pin name cleanly without colliding
                    clonedPin.Name = srcPin.Name;
                    createdAttachedPins.add(clonedPin);
                    createdBodyWithAttachedPins.add(clonedPin);
                }

                Document_Template_Section__c clonedOwner = buildClonedSection(
                    unit.section,
                    analysis.targetTemplate.Id,
                    unit.checkItem.newName,
                    0,
                    analysis.checkResult.crossObject,
                    clonedRuleIdMap,
                    analysis.tableRenameMap
                );
                createdBodyWithAttachedPins.add(clonedOwner);
            }

            // Ensure attached pins never collide with existing or newly allocated target names
            if (!createdAttachedPins.isEmpty()) {
                Set<String> usedLowerNames = collectUsedLowerNames(analysis.targetOrdered, activeUnits);
                for (Document_Template_Section__c pinRec : createdAttachedPins) {
                    String resolvedPinName = resolveUniqueName(pinRec.Name, usedLowerNames);
                    usedLowerNames.add(resolvedPinName.toLowerCase());
                    pinRec.Name = resolvedPinName;
                }
            }

            if (!bandsToReplace.isEmpty()) {
                update as user bandsToReplace;
            }

            List<Document_Template_Section__c> allNewSections = new List<Document_Template_Section__c>();
            allNewSections.addAll(createdStandaloneBands);
            allNewSections.addAll(createdPagePins);
            allNewSections.addAll(createdBodyWithAttachedPins);

            if (!allNewSections.isEmpty()) {
                Map<Id, Decimal> previousSeqById = new Map<Id, Decimal>();
                for (Document_Template_Section__c existingBody : analysis.targetOrdered.allBodyOrdered) {
                    previousSeqById.put(existingBody.Id, existingBody.Sequence__c);
                }

                // Assign contiguous body sequences on both inserted and shifted pre-existing sections
                List<Document_Template_Section__c> orderedTargetBody = assembleTargetBodyOrder(
                    analysis.targetOrdered,
                    createdPagePins,
                    createdBodyWithAttachedPins,
                    insertAfterSectionId
                );
                for (Integer i = 0; i < orderedTargetBody.size(); i++) {
                    orderedTargetBody[i].Sequence__c = i;
                }

                insert as user allNewSections;

                // Update only pre-existing target body sections whose sequence changed
                List<Document_Template_Section__c> existingToUpdate = new List<Document_Template_Section__c>();
                Set<Id> newlyInsertedIds = new Map<Id, Document_Template_Section__c>(allNewSections).keySet();
                for (Integer i = 0; i < orderedTargetBody.size(); i++) {
                    Document_Template_Section__c row = orderedTargetBody[i];
                    if (row.Id != null && !newlyInsertedIds.contains(row.Id) && previousSeqById.get(row.Id) != i) {
                        existingToUpdate.add(new Document_Template_Section__c(Id = row.Id, Sequence__c = i));
                    }
                }
                if (!existingToUpdate.isEmpty()) {
                    update as user existingToUpdate;
                }
            }

            // Copy missing translations
            List<Id> createdTranslationIds = new List<Id>();
            if (opts.copyTranslations != false && !analysis.translationPlan.rowsToInsert.isEmpty()) {
                insert as user analysis.translationPlan.rowsToInsert;
                for (Translator__c tr : analysis.translationPlan.rowsToInsert) {
                    createdTranslationIds.add(tr.Id);
                }
            }

            // Re-query created and replaced sections after final sequencing to record accurate undo state
            List<Id> allCreatedSectionIds = new List<Id>();
            for (Document_Template_Section__c rec : allNewSections) {
                allCreatedSectionIds.add(rec.Id);
            }
            Set<Id> pinIdSet = new Set<Id>();
            for (Document_Template_Section__c rec : createdPagePins) {
                pinIdSet.add(rec.Id);
            }
            for (Document_Template_Section__c rec : createdAttachedPins) {
                pinIdSet.add(rec.Id);
            }

            Set<Id> verifyQueryIds = new Set<Id>(allCreatedSectionIds);
            if (replacedHeaderId != null) {
                verifyQueryIds.add(replacedHeaderId);
            }
            if (replacedFooterId != null) {
                verifyQueryIds.add(replacedFooterId);
            }
            Map<Id, Document_Template_Section__c> finalStateById = verifyQueryIds.isEmpty()
                ? new Map<Id, Document_Template_Section__c>()
                : new Map<Id, Document_Template_Section__c>(querySectionsByIds(verifyQueryIds));

            UndoPayload payload = new UndoPayload();
            payload.v = 1;
            payload.src = String.valueOf(analysis.sourceTemplate.Id);
            payload.tgt = String.valueOf(analysis.targetTemplate.Id);
            payload.uid = String.valueOf(UserInfo.getUserId());
            payload.org = String.valueOf(UserInfo.getOrganizationId());
            payload.ts = DateTime.now().getTime();
            payload.secs = new List<UndoSectionRecord>();
            payload.rules = new List<String>();
            for (Id rid : createdRuleIds) {
                payload.rules.add(String.valueOf(rid));
            }
            payload.trs = new List<String>();
            for (Id trId : createdTranslationIds) {
                payload.trs.add(String.valueOf(trId));
            }

            for (Id createdId : allCreatedSectionIds) {
                Document_Template_Section__c finalRow = finalStateById.get(createdId);
                UndoSectionRecord usr = new UndoSectionRecord();
                usr.id = String.valueOf(createdId);
                usr.hash = computeSectionHash(finalRow);
                usr.lastModMs = finalRow.LastModifiedDate != null ? finalRow.LastModifiedDate.getTime() : payload.ts;
                payload.secs.add(usr);
            }

            if (repHdrSnap != null && finalStateById.containsKey(replacedHeaderId)) {
                Document_Template_Section__c hdrRow = finalStateById.get(replacedHeaderId);
                repHdrSnap.postHash = computeSectionHash(hdrRow);
                repHdrSnap.postLastModMs = hdrRow.LastModifiedDate != null ? hdrRow.LastModifiedDate.getTime() : payload.ts;
                payload.repHdr = repHdrSnap;
            }
            if (repFtrSnap != null && finalStateById.containsKey(replacedFooterId)) {
                Document_Template_Section__c ftrRow = finalStateById.get(replacedFooterId);
                repFtrSnap.postHash = computeSectionHash(ftrRow);
                repFtrSnap.postLastModMs = ftrRow.LastModifiedDate != null ? ftrRow.LastModifiedDate.getTime() : payload.ts;
                payload.repFtr = repFtrSnap;
            }

            CopyResult result = new CopyResult();
            result.sourceTemplateId = analysis.sourceTemplate.Id;
            result.targetTemplateId = analysis.targetTemplate.Id;
            result.createdSectionIds = allCreatedSectionIds;
            result.createdPinIds = new List<Id>(pinIdSet);
            result.createdRuleIds = createdRuleIds;
            result.createdTranslationIds = createdTranslationIds;
            result.replacedHeaderId = replacedHeaderId;
            result.replacedFooterId = replacedFooterId;
            result.renamedTables = analysis.tableRenameMap;
            result.warnings = analysis.checkResult.templateWarnings;
            result.translationConflicts = analysis.checkResult.translationConflicts;
            result.sections = analysis.checkResult.sections;
            result.undoToken = signUndoPayload(payload);
            return result;
        } catch (AuraHandledException ahe) {
            Database.rollback(sp);
            throw ahe;
        } catch (Exception ex) {
            Database.rollback(sp);
            throw handled(ex);
        }
    }

    /**
     * @description Undoes a previous copy() transaction identified by token.
     *              Refuses if target is locked, any copied/replaced section was edited or missing,
     *              or ownership checks fail on any referenced section, rule, or translation.
     */
    @AuraEnabled
    public static UndoResult undo(String token) {
        Savepoint sp = Database.setSavepoint();
        try {
            UndoPayload payload = parseAndVerifyUndoToken(token);
            Id targetId = (Id) payload.tgt;

            Document_Template__c target = queryTemplateOrThrow(targetId, 'Target template no longer exists.');
            if (target.IsActive__c == true || target.Previously_Active__c == true) {
                throw handled('Cannot undo copy: target template is now locked.');
            }

            Set<Id> createdSectionIds = parseIdSet(payload.secs);
            Set<Id> claimedRuleIds = parseIdListToSet(payload.rules);
            Set<Id> claimedTransIds = parseIdListToSet(payload.trs);

            // Verify every created section belongs to targetTemplateId, was created by current user, and is unedited
            Map<Id, Document_Template_Section__c> dbCreatedById = createdSectionIds.isEmpty()
                ? new Map<Id, Document_Template_Section__c>()
                : new Map<Id, Document_Template_Section__c>(querySectionsByIds(createdSectionIds));

            if (dbCreatedById.size() != createdSectionIds.size()) {
                throw handled('Cannot undo copy: one or more copied sections have already been deleted or are inaccessible.');
            }

            Set<Id> verifiedOwnedRuleIds = new Set<Id>();
            for (UndoSectionRecord rec : payload.secs) {
                Id sid = (Id) rec.id;
                Document_Template_Section__c dbSec = dbCreatedById.get(sid);
                if (dbSec.Document_Template__c != targetId || dbSec.CreatedById != UserInfo.getUserId()) {
                    throw handled('Cannot undo copy: ownership verification failed for section ' + sid + '.');
                }
                Long dbLastMod = dbSec.LastModifiedDate != null ? dbSec.LastModifiedDate.getTime() : 0;
                if (dbLastMod > rec.lastModMs || computeSectionHash(dbSec) != rec.hash) {
                    throw handled('Cannot undo copy: section "' + dbSec.Name + '" has been edited since it was copied.');
                }
                if (dbSec.RuleId__c != null) {
                    verifiedOwnedRuleIds.add(dbSec.RuleId__c);
                }
                if (dbSec.Section_Visibility_Rule__c != null) {
                    verifiedOwnedRuleIds.add(dbSec.Section_Visibility_Rule__c);
                }
            }

            // Replaced header/footer may also hold newly cloned rules before restore
            List<ReplacedBandSnapshot> bandsToRestore = new List<ReplacedBandSnapshot>();
            if (payload.repHdr != null) {
                bandsToRestore.add(payload.repHdr);
            }
            if (payload.repFtr != null) {
                bandsToRestore.add(payload.repFtr);
            }

            Set<Id> replacedBandIds = new Set<Id>();
            for (ReplacedBandSnapshot snap : bandsToRestore) {
                replacedBandIds.add((Id) snap.id);
            }
            Map<Id, Document_Template_Section__c> dbReplacedById = replacedBandIds.isEmpty()
                ? new Map<Id, Document_Template_Section__c>()
                : new Map<Id, Document_Template_Section__c>(querySectionsByIds(replacedBandIds));

            if (dbReplacedById.size() != replacedBandIds.size()) {
                throw handled('Cannot undo copy: replaced Header/Footer section no longer exists.');
            }
            for (ReplacedBandSnapshot snap : bandsToRestore) {
                Document_Template_Section__c band = dbReplacedById.get((Id) snap.id);
                if (band.Document_Template__c != targetId || band.Type__c != snap.bandType) {
                    throw handled('Cannot undo copy: ownership verification failed for replaced ' + snap.bandType + '.');
                }
                Long dbLastMod = band.LastModifiedDate != null ? band.LastModifiedDate.getTime() : 0;
                if (dbLastMod > snap.postLastModMs || computeSectionHash(band) != snap.postHash) {
                    throw handled('Cannot undo copy: replaced ' + snap.bandType + ' has been edited since copy.');
                }
                if (band.RuleId__c != null) {
                    verifiedOwnedRuleIds.add(band.RuleId__c);
                }
                if (band.Section_Visibility_Rule__c != null) {
                    verifiedOwnedRuleIds.add(band.Section_Visibility_Rule__c);
                }
            }

            // Never trust client rule IDs: every claimed rule must belong exclusively to these verified sections and current user
            for (Id rid : claimedRuleIds) {
                if (!verifiedOwnedRuleIds.contains(rid)) {
                    throw handled('Cannot undo copy: rule ownership verification failed.');
                }
            }
            if (!claimedRuleIds.isEmpty()) {
                List<Rule__c> dbRules = [
                    SELECT Id, CreatedById
                    FROM Rule__c
                    WHERE Id IN :claimedRuleIds
                    WITH USER_MODE
                ];
                if (dbRules.size() != claimedRuleIds.size()) {
                    throw handled('Cannot undo copy: one or more copied rules no longer exist.');
                }
                for (Rule__c r : dbRules) {
                    if (r.CreatedById != UserInfo.getUserId()) {
                        throw handled('Cannot undo copy: rule creator mismatch.');
                    }
                }
                Set<Id> allowedReferrers = new Set<Id>(createdSectionIds);
                allowedReferrers.addAll(replacedBandIds);
                Integer externalRefs = [
                    SELECT COUNT()
                    FROM Document_Template_Section__c
                    WHERE Id NOT IN :allowedReferrers
                      AND (RuleId__c IN :claimedRuleIds OR Section_Visibility_Rule__c IN :claimedRuleIds)
                    WITH USER_MODE
                ];
                if (externalRefs > 0) {
                    throw handled('Cannot undo copy: a copied rule is referenced by another section.');
                }
            }

            // Verify translations belong to targetTemplateId and current user
            List<Translator__c> translationsToDelete = new List<Translator__c>();
            if (!claimedTransIds.isEmpty()) {
                translationsToDelete = [
                    SELECT Id, DocumentTemplate__c, CreatedById
                    FROM Translator__c
                    WHERE Id IN :claimedTransIds
                    WITH USER_MODE
                ];
                if (translationsToDelete.size() != claimedTransIds.size()) {
                    throw handled('Cannot undo copy: one or more copied translations no longer exist.');
                }
                for (Translator__c tr : translationsToDelete) {
                    if (tr.DocumentTemplate__c != targetId || tr.CreatedById != UserInfo.getUserId()) {
                        throw handled('Cannot undo copy: translation ownership verification failed.');
                    }
                }
            }

            // Execute undo: restore replaced Header/Footer first (detaches any cloned rules), then delete created records
            Id restoredHeaderId = null;
            Id restoredFooterId = null;
            if (!bandsToRestore.isEmpty()) {
                List<Document_Template_Section__c> restoredBands = new List<Document_Template_Section__c>();
                for (ReplacedBandSnapshot snap : bandsToRestore) {
                    Document_Template_Section__c band = restoreBandFromSnapshot(snap);
                    restoredBands.add(band);
                    if (snap.bandType == 'Header') {
                        restoredHeaderId = band.Id;
                    } else if (snap.bandType == 'Footer') {
                        restoredFooterId = band.Id;
                    }
                }
                update as user restoredBands;
            }

            if (!dbCreatedById.isEmpty()) {
                delete as user dbCreatedById.values();
            }
            if (!claimedRuleIds.isEmpty()) {
                delete as user [SELECT Id FROM Rule__c WHERE Id IN :claimedRuleIds WITH USER_MODE];
            }
            if (!translationsToDelete.isEmpty()) {
                delete as user translationsToDelete;
            }

            renumberBodySections(targetId);

            UndoResult res = new UndoResult();
            res.targetTemplateId = targetId;
            res.deletedSectionIds = new List<Id>(createdSectionIds);
            res.deletedRuleIds = new List<Id>(claimedRuleIds);
            res.deletedTranslationIds = new List<Id>(claimedTransIds);
            res.restoredHeaderId = restoredHeaderId;
            res.restoredFooterId = restoredFooterId;
            res.message = 'Copy undone successfully.';
            return res;
        } catch (AuraHandledException ahe) {
            Database.rollback(sp);
            throw ahe;
        } catch (Exception ex) {
            Database.rollback(sp);
            throw handled(ex);
        }
    }

    /**
     * @description Duplicates a single body or page-pinned section on the same template immediately
     *              after the original. Refuses Header, Footer, and locked templates.
     */
    @AuraEnabled
    public static DuplicateResult duplicate(Id sectionId) {
        Savepoint sp = Database.setSavepoint();
        try {
            if (sectionId == null) {
                throw handled('Section ID is required.');
            }
            List<Document_Template_Section__c> queried = querySectionsByIds(new Set<Id>{ sectionId });
            if (queried.isEmpty()) {
                throw handled('Section not found.');
            }
            Document_Template_Section__c original = queried[0];
            if (original.Type__c == 'Header' || original.Type__c == 'Footer') {
                throw handled('Header and Footer sections cannot be duplicated.');
            }

            Document_Template__c template = queryTemplateOrThrow(original.Document_Template__c, 'Template not found.');
            if (template.IsActive__c == true || template.Previously_Active__c == true) {
                throw handled('Cannot duplicate a section on a locked template.');
            }

            List<Document_Template_Section__c> allSections = queryTemplateSections(template.Id);
            OrderedSections ordered = classifyTemplateSections(allSections);

            if (ordered.sectionAttachedPinIds.contains(original.Id)) {
                throw handled('Section-attached pins cannot be duplicated independently; duplicate the section they belong to.');
            }

            List<Document_Template_Section__c> attachedPins = ordered.attachedPinsByOwner.containsKey(original.Id)
                ? ordered.attachedPinsByOwner.get(original.Id)
                : new List<Document_Template_Section__c>();

            Set<String> usedLowerNames = new Set<String>();
            for (Document_Template_Section__c s : allSections) {
                if (String.isNotBlank(s.Name)) {
                    usedLowerNames.add(s.Name.toLowerCase());
                }
            }

            String newName = resolveUniqueName(original.Name, usedLowerNames);
            usedLowerNames.add(newName.toLowerCase());

            List<Document_Template_Section__c> ruleSources = new List<Document_Template_Section__c>();
            if (original.RuleId__c != null || original.Section_Visibility_Rule__c != null) {
                ruleSources.add(original);
            }
            ruleSources.addAll(attachedPins);

            List<Id> createdRuleIds = new List<Id>();
            Map<Id, Id> clonedRuleIdMap = deepCloneRulesBulk(ruleSources, createdRuleIds);

            List<Document_Template_Section__c> clonedItems = new List<Document_Template_Section__c>();
            List<Document_Template_Section__c> clonedPins = new List<Document_Template_Section__c>();
            for (Document_Template_Section__c srcPin : attachedPins) {
                String pinName = resolveUniqueName(srcPin.Name, usedLowerNames);
                usedLowerNames.add(pinName.toLowerCase());
                Document_Template_Section__c clonedPin = buildClonedSection(
                    srcPin, template.Id, pinName, 0, false, clonedRuleIdMap, new Map<String, String>()
                );
                clonedPins.add(clonedPin);
                clonedItems.add(clonedPin);
            }

            Document_Template_Section__c clonedMain = buildClonedSection(
                original, template.Id, newName, 0, false, clonedRuleIdMap, new Map<String, String>()
            );
            clonedItems.add(clonedMain);

            // Place duplicate immediately after the original in body sequence
            List<Document_Template_Section__c> reordered = new List<Document_Template_Section__c>();
            Boolean inserted = false;
            for (Document_Template_Section__c existing : ordered.allBodyOrdered) {
                reordered.add(existing);
                if (existing.Id == original.Id) {
                    reordered.addAll(clonedItems);
                    inserted = true;
                }
            }
            if (!inserted) {
                reordered.addAll(clonedItems);
            }

            insert as user clonedItems;

            List<Document_Template_Section__c> seqUpdates = new List<Document_Template_Section__c>();
            for (Integer i = 0; i < reordered.size(); i++) {
                seqUpdates.add(new Document_Template_Section__c(Id = reordered[i].Id, Sequence__c = i));
            }
            update as user seqUpdates;

            DuplicateResult res = new DuplicateResult();
            res.templateId = template.Id;
            res.sourceSectionId = original.Id;
            res.newSectionId = clonedMain.Id;
            res.newName = newName;
            res.createdRuleIds = createdRuleIds;
            for (Document_Template_Section__c c : clonedItems) {
                res.createdSectionIds.add(c.Id);
            }
            for (Document_Template_Section__c p : clonedPins) {
                res.createdPinIds.add(p.Id);
            }
            if (newName != original.Name) {
            }
            return res;
        } catch (AuraHandledException ahe) {
            Database.rollback(sp);
            throw ahe;
        } catch (Exception ex) {
            Database.rollback(sp);
            throw handled(ex);
        }
    }

    // ==================== Shared Analysis Logic (check & copy) ====================

    private static CopyAnalysis analyzeCopy(
        Id sourceTemplateId,
        Id targetTemplateId,
        List<Id> sectionIds,
        CopyOptions opts
    ) {
        if (sourceTemplateId == null || targetTemplateId == null) {
            throw handled('Both source and target template IDs are required.');
        }
        if (sourceTemplateId == targetTemplateId) {
            throw handled('Cannot copy sections into the same template; use Duplicate instead.');
        }
        if (sectionIds == null || sectionIds.isEmpty()) {
            throw handled('Select at least one section to copy.');
        }

        List<Document_Template__c> templates = [
            SELECT Id, Name, Related_To_Type__c, IsActive__c, Previously_Active__c,
                   ClassId__c, FlowId__c, Currency_Settings__c, PDF_Page_Properties__c
            FROM Document_Template__c
            WHERE Id IN :new Set<Id>{ sourceTemplateId, targetTemplateId }
            WITH USER_MODE
        ];
        Map<Id, Document_Template__c> tmplById = new Map<Id, Document_Template__c>(templates);
        Document_Template__c source = tmplById.get(sourceTemplateId);
        Document_Template__c target = tmplById.get(targetTemplateId);
        if (source == null) {
            throw handled('Source template not found.');
        }
        if (target == null) {
            throw handled('Target template not found.');
        }
        if (target.IsActive__c == true || target.Previously_Active__c == true) {
            throw handled('Target template "' + target.Name + '" is locked and cannot receive copied sections.');
        }

        List<Document_Template_Section__c> sourceSections = queryTemplateSections(sourceTemplateId);
        List<Document_Template_Section__c> targetSections = queryTemplateSections(targetTemplateId);
        OrderedSections sourceOrdered = classifyTemplateSections(sourceSections);
        OrderedSections targetOrdered = classifyTemplateSections(targetSections);

        Map<Id, Document_Template_Section__c> sourceById = new Map<Id, Document_Template_Section__c>(sourceSections);

        // Deduplicate user selection while preserving order; reject unknown / section-attached pins
        Set<Id> selectedSet = new Set<Id>();
        List<Id> orderedSelectedIds = new List<Id>();
        for (Id sid : sectionIds) {
            if (sid == null || selectedSet.contains(sid)) {
                continue;
            }
            Document_Template_Section__c sec = sourceById.get(sid);
            if (sec == null) {
                throw handled('Section ' + sid + ' does not belong to the source template.');
            }
            if (sourceOrdered.sectionAttachedPinIds.contains(sid)) {
                throw handled('Section-attached pins cannot be selected on their own; select their owning section instead.');
            }
            selectedSet.add(sid);
            orderedSelectedIds.add(sid);
        }

        // Expand ##Name## table dependencies recursively (cycle-safe)
        Map<Id, String> autoReasonById = new Map<Id, String>();
        Set<Id> includedIds = new Set<Id>(orderedSelectedIds);
        List<Id> expansionQueue = new List<Id>(orderedSelectedIds);
        Set<Id> visitedForRefs = new Set<Id>();
        List<String> missingEmbedRefs = new List<String>();

        while (!expansionQueue.isEmpty()) {
            Id currentId = expansionQueue.remove(0);
            if (visitedForRefs.contains(currentId)) {
                continue;
            }
            visitedForRefs.add(currentId);
            Document_Template_Section__c cur = sourceById.get(currentId);
            if (cur == null) {
                continue;
            }

            List<String> scanTexts = new List<String>{ cur.Section_Content__c };
            List<Document_Template_Section__c> pins = sourceOrdered.attachedPinsByOwner.get(currentId);
            if (pins != null) {
                for (Document_Template_Section__c pin : pins) {
                    scanTexts.add(pin.Section_Content__c);
                }
            }

            for (String refName : extractTableEmbedNames(scanTexts)) {
                Document_Template_Section__c depTable = sourceOrdered.tablesByName.get(refName);
                if (depTable != null) {
                    if (!includedIds.contains(depTable.Id)) {
                        includedIds.add(depTable.Id);
                        autoReasonById.put(depTable.Id, 'Embedded by "' + cur.Name + '" via ##' + refName + '##');
                        expansionQueue.add(depTable.Id);
                    }
                } else if (!targetOrdered.tablesByName.containsKey(refName)) {
                    missingEmbedRefs.add(refName);
                }
            }
        }

        if (includedIds.size() > MAX_SECTIONS_PER_COPY) {
            throw handled(
                'A maximum of ' + MAX_SECTIONS_PER_COPY + ' sections can be copied at once ('
                + includedIds.size() + ' selected/auto-included). Please copy in smaller batches.'
            );
        }

        // Preserve source pick order for deterministic naming & ordering
        List<Document_Template_Section__c> finalSourceSections = new List<Document_Template_Section__c>();
        for (Document_Template_Section__c pickable : sourceOrdered.pickableSections) {
            if (includedIds.contains(pickable.Id)) {
                finalSourceSections.add(pickable);
            }
        }

        Boolean crossObject = !equalsIgnoreCaseTrim(source.Related_To_Type__c, target.Related_To_Type__c);
        Schema.DescribeSObjectResult targetDescribe = crossObject ? resolveSObjectDescribe(target.Related_To_Type__c) : null;
        Map<String, Schema.ChildRelationship> targetChildRelsByName = new Map<String, Schema.ChildRelationship>();
        if (targetDescribe != null) {
            for (Schema.ChildRelationship cr : targetDescribe.getChildRelationships()) {
                if (cr.getRelationshipName() != null) {
                    targetChildRelsByName.put(cr.getRelationshipName().toLowerCase(), cr);
                }
            }
        }

        Set<String> usedLowerNames = collectUsedLowerNames(targetOrdered, null);
        Map<String, String> tableRenameMap = new Map<String, String>();

        CopyAnalysis analysis = new CopyAnalysis();
        analysis.sourceTemplate = source;
        analysis.targetTemplate = target;
        analysis.sourceOrdered = sourceOrdered;
        analysis.targetOrdered = targetOrdered;
        analysis.tableRenameMap = tableRenameMap;

        CheckResult checkRes = analysis.checkResult;
        checkRes.sourceTemplateId = source.Id;
        checkRes.targetTemplateId = target.Id;
        checkRes.sourceTemplateName = source.Name;
        checkRes.targetTemplateName = target.Name;
        checkRes.sourceRelatedTo = source.Related_To_Type__c;
        checkRes.targetRelatedTo = target.Related_To_Type__c;
        checkRes.crossObject = crossObject;
        checkRes.totalSectionCount = finalSourceSections.size();

        Boolean hasHeaderSelected = false;
        Boolean hasFooterSelected = false;

        // Analyze each section
        for (Document_Template_Section__c sec : finalSourceSections) {
            PlannedUnit unit = new PlannedUnit();
            unit.section = sec;
            if (sourceOrdered.attachedPinsByOwner.containsKey(sec.Id)) {
                unit.attachedPins = sourceOrdered.attachedPinsByOwner.get(sec.Id);
            }
            unit.isHeader = sec.Type__c == 'Header';
            unit.isFooter = sec.Type__c == 'Footer';
            String grp = sourceOrdered.groupById.get(sec.Id);
            unit.isPagePin = grp == GROUP_PINNED;

            if (unit.isHeader) {
                hasHeaderSelected = true;
            }
            if (unit.isFooter) {
                hasFooterSelected = true;
            }

            SectionCheckResult item = unit.checkItem;
            item.sectionId = sec.Id;
            item.name = sec.Name;
            item.type = sec.Type__c;
            item.sectionGroup = grp;
            item.pinAttach = sourceOrdered.pinAttachById.get(sec.Id);
            item.attachedPinCount = unit.attachedPins.size();
            item.autoIncluded = autoReasonById.containsKey(sec.Id);
            item.autoIncludedReason = autoReasonById.get(sec.Id);

            Boolean hasOwnRule = sec.RuleId__c != null || sec.Section_Visibility_Rule__c != null;
            Boolean pinHasRule = false;
            for (Document_Template_Section__c p : unit.attachedPins) {
                if (p.RuleId__c != null || p.Section_Visibility_Rule__c != null) {
                    pinHasRule = true;
                    break;
                }
            }
            item.hasRule = hasOwnRule || pinHasRule;

            // Header / Footer handling (Rule 5)
            if (unit.isHeader && targetOrdered.headerSection != null) {
                if (opts.replaceHeader == true) {
                    unit.replaceExistingBand = true;
                    unit.targetBandToReplace = targetOrdered.headerSection;
                    item.newName = targetOrdered.headerSection.Name;
                    item.willCopy = true;
                    item.messages.add('The copied header will replace the existing one. Undo brings it back.');
                    markAttention(item);
                } else {
                    item.newName = targetOrdered.headerSection.Name;
                    item.willCopy = false;
                    item.messages.add('There is already a header. It is kept unless you choose to replace it.');
                    markAttention(item);
                }
            } else if (unit.isFooter && targetOrdered.footerSection != null) {
                if (opts.replaceFooter == true) {
                    unit.replaceExistingBand = true;
                    unit.targetBandToReplace = targetOrdered.footerSection;
                    item.newName = targetOrdered.footerSection.Name;
                    item.willCopy = true;
                    item.messages.add('The copied footer will replace the existing one. Undo brings it back.');
                    markAttention(item);
                } else {
                    item.newName = targetOrdered.footerSection.Name;
                    item.willCopy = false;
                    item.messages.add('There is already a footer. It is kept unless you choose to replace it.');
                    markAttention(item);
                }
            } else {
                String resolvedName = resolveUniqueName(sec.Name, usedLowerNames);
                usedLowerNames.add(resolvedName.toLowerCase());
                item.newName = resolvedName;
                item.renamed = resolvedName != sec.Name;
                if (item.renamed) {
                    if (sec.Type__c == 'Table') {
                        tableRenameMap.put(sec.Name, resolvedName);
                    }
                }
            }

            // Cross-object analysis (Rule 7)
            if (crossObject && item.willCopy) {
                // 1. Visibility / filter rules on source object
                if (item.hasRule) {
                    item.ruleSkipped = true;
                    item.requiresAcknowledgement = true;
                    item.messages.add(
                        'Rule removed for cross-object copy (' + source.Related_To_Type__c + ' to ' + target.Related_To_Type__c
                        + '): this section will ALWAYS print in the target template.'
                    );
                    if (opts.acknowledged != true) {
                        item.status = STATUS_BLOCKED;
                    } else {
                        markAttention(item);
                    }
                }

                // 2. Source-object merge fields
                Set<String> foundSourceMergeFields = collectSourceObjectMergeFields(
                    unit, source.Related_To_Type__c, target.Related_To_Type__c
                );
                if (!foundSourceMergeFields.isEmpty()) {
                    List<String> sortedFields = new List<String>(foundSourceMergeFields);
                    sortedFields.sort();
                    item.mergeFields = sortedFields;
                    item.messages.add(
                        'These ' + source.Related_To_Type__c + ' fields will print as written, not as values: '
                        + String.join(sortedFields, ', ') + '.'
                    );
                    markAttention(item);
                }

                // 3. Related Objects repeating relationship check
                if (sec.Type__c == 'Related Objects') {
                    analyzeCrossObjectRelatedList(sec, target, targetDescribe, item, opts);
                }

                // 4. dxTableV1 repeating rows check
                if (sec.Type__c == 'Table' && String.isNotBlank(sec.Section_Details__c)) {
                    analyzeCrossObjectDynamicTable(sec, target, targetChildRelsByName, item, opts);
                }
            }


            if (item.status == STATUS_BLOCKED && !item.requiresAcknowledgement) {
                item.hardBlocked = true;
                item.willCopy = false;
            } else if (item.status == STATUS_BLOCKED && opts.acknowledged != true) {
                item.willCopy = false;
            }

            analysis.units.add(unit);
            checkRes.sections.add(item);
        }

        // Note any batch-wide table rename rewrite info
        if (!tableRenameMap.isEmpty()) {
            checkRes.templateWarnings.add(
                'Renamed embedded table references (##Name##) will be automatically updated inside copied sections.'
            );
        }
        if (!missingEmbedRefs.isEmpty()) {
            checkRes.templateWarnings.add(
                'Embedded table reference(s) not found in source or target: ##'
                + String.join(missingEmbedRefs, '##, ##') + '##.'
            );
        }

        // Template-level warnings (Rules 5 & 8)
        if (!equalsSafe(source.ClassId__c, target.ClassId__c) || !equalsSafe(source.FlowId__c, target.FlowId__c)) {
            checkRes.templateWarnings.add(
                'Source and target templates use different Apex class or Flow settings; %%custom%% merge values may print blank.'
            );
        }
        if (!currencySettingsEqual(source.Currency_Settings__c, target.Currency_Settings__c)) {
            checkRes.templateWarnings.add(
                'Source and target templates have different currency settings; currency amounts will follow the target template\'s settings.'
            );
        }
        if (hasHeaderSelected || hasFooterSelected) {
            appendPagePropertyWarnings(source, target, sourceOrdered, targetOrdered, hasHeaderSelected, hasFooterSelected, checkRes.templateWarnings);
        }

        // Translation plan (Rule 10)
        if (opts.copyTranslations != false) {
            analysis.translationPlan = planTranslations(source.Id, target.Id, analysis.units);
            checkRes.translationsToAddCount = analysis.translationPlan.rowsToInsert.size();
            checkRes.translationConflicts = analysis.translationPlan.conflicts;
        }

        // Aggregate readiness flags
        Boolean anyHardBlock = false;
        Boolean anyNeedsAck = false;
        Boolean anyUnackedBlock = false;
        Integer copyableCount = 0;

        for (SectionCheckResult scr : checkRes.sections) {
            if (scr.hardBlocked) {
                anyHardBlock = true;
            }
            if (scr.requiresAcknowledgement) {
                anyNeedsAck = true;
            }
            if (scr.status == STATUS_BLOCKED) {
                anyUnackedBlock = true;
            }
            if (scr.willCopy) {
                copyableCount++;
            }
        }

        checkRes.requiresAcknowledgement = anyNeedsAck;
        checkRes.canCopyIfAcknowledged = !anyHardBlock && checkRes.sections.size() > 0;
        checkRes.canCopy = !anyHardBlock && !anyUnackedBlock && copyableCount > 0;
        if (!anyHardBlock && !anyUnackedBlock && copyableCount == 0 && !checkRes.sections.isEmpty()) {
            checkRes.templateWarnings.add(
                'No sections will be copied because selected Header/Footer sections already exist on the target template.'
            );
        }

        return analysis;
    }

    private static void analyzeCrossObjectRelatedList(
        Document_Template_Section__c sec,
        Document_Template__c target,
        Schema.DescribeSObjectResult targetDescribe,
        SectionCheckResult item,
        CopyOptions opts
    ) {
        if (String.isBlank(sec.Section_Content__c)) {
            return;
        }
        Map<String, Object> parsed = parseJsonMap(sec.Section_Content__c);
        if (parsed == null) {
            return;
        }
        String childObjName = parsed.containsKey('mainChildObject')
            ? String.valueOf(parsed.get('mainChildObject'))
            : sec.ChildObject__c;
        String lookupFieldName = parsed.containsKey('childLookupfieldAPIname')
            ? String.valueOf(parsed.get('childLookupfieldAPIname'))
            : null;
        if (String.isBlank(childObjName)) {
            return;
        }

        // First verify whether childObjName + lookupFieldName exist in the org schema.
        // ROsectionAutomationController runs `SELECT ... FROM <childObjName> WHERE <lookupFieldName> = :recordId`
        // inside a try/catch setting sectionFailure (aborting generation) ONLY if SOQL itself errors.
        Schema.DescribeSObjectResult childDescribe = resolveSObjectDescribe(childObjName);
        if (childDescribe == null) {
            item.hardBlocked = true;
            item.requiresAcknowledgement = false;
            item.status = STATUS_BLOCKED;
            item.messages.add('Related list child object "' + childObjName + '" does not exist; PDF generation would fail.');
            return;
        }
        if (String.isNotBlank(lookupFieldName) && !childDescribe.fields.getMap().containsKey(lookupFieldName.toLowerCase())) {
            item.hardBlocked = true;
            item.requiresAcknowledgement = false;
            item.status = STATUS_BLOCKED;
            item.messages.add('Related list lookup field "' + childObjName + '.' + lookupFieldName + '" does not exist; PDF generation would fail.');
            return;
        }

        // Check whether a matching relationship exists on the target object
        Boolean matchesTarget = false;
        if (targetDescribe != null) {
            for (Schema.ChildRelationship cr : targetDescribe.getChildRelationships()) {
                if (cr.getChildSObject() != null && String.valueOf(cr.getChildSObject()).equalsIgnoreCase(childObjName)) {
                    if (String.isBlank(lookupFieldName) || (cr.getField() != null && String.valueOf(cr.getField()).equalsIgnoreCase(lookupFieldName))) {
                        matchesTarget = true;
                        break;
                    }
                }
            }
        }

        if (!matchesTarget) {
            item.requiresAcknowledgement = true;
            item.messages.add(
                'Related list (' + childObjName + (String.isNotBlank(lookupFieldName) ? '.' + lookupFieldName : '')
                + ') does not relate to "' + target.Related_To_Type__c + '"; PDF generation will print an empty table.'
            );
            if (opts.acknowledged != true) {
                item.status = STATUS_BLOCKED;
            } else {
                markAttention(item);
            }
        }
    }

    private static void analyzeCrossObjectDynamicTable(
        Document_Template_Section__c sec,
        Document_Template__c target,
        Map<String, Schema.ChildRelationship> targetChildRelsByName,
        SectionCheckResult item,
        CopyOptions opts
    ) {
        Map<String, Object> details = parseJsonMap(sec.Section_Details__c);
        if (details == null || !(details.get('dxTableV1') instanceof Map<String, Object>)) {
            return;
        }
        Map<String, Object> dxTable = (Map<String, Object>) details.get('dxTableV1');
        if (!(dxTable.get('repeat') instanceof Map<String, Object>)) {
            return;
        }
        Map<String, Object> repeatCfg = (Map<String, Object>) dxTable.get('repeat');
        if (repeatCfg.get('enabled') != true) {
            return;
        }
        String relName = repeatCfg.get('relationship') == null ? '' : String.valueOf(repeatCfg.get('relationship')).trim();
        if (String.isBlank(relName)) {
            return;
        }

        // MergeFieldsClass.expandDynamicTable returns content unchanged when relationship is missing on target object (never fails generation)
        if (!targetChildRelsByName.containsKey(relName.toLowerCase())) {
            item.requiresAcknowledgement = true;
            item.messages.add(
                'Dynamic table repeating relationship "' + relName + '" does not exist on "' + target.Related_To_Type__c
                + '"; repeating rows will print empty/unexpanded.'
            );
            if (opts.acknowledged != true) {
                item.status = STATUS_BLOCKED;
            } else {
                markAttention(item);
            }
        }
    }

    // ==================== Rule Bulk Deep-Clone (Rule 6) ====================

    private static Map<Id, Id> deepCloneRulesBulk(
        List<Document_Template_Section__c> sourceSections,
        List<Id> outCreatedRuleIds
    ) {
        Set<Id> ruleIds = new Set<Id>();
        for (Document_Template_Section__c s : sourceSections) {
            if (s.RuleId__c != null) {
                ruleIds.add(s.RuleId__c);
            }
            if (s.Section_Visibility_Rule__c != null) {
                ruleIds.add(s.Section_Visibility_Rule__c);
            }
        }
        Map<Id, Id> oldToNewRuleId = new Map<Id, Id>();
        if (ruleIds.isEmpty()) {
            return oldToNewRuleId;
        }

        List<Rule__c> sourceRules = [
            SELECT Id, Evaluation_Object__c, Rule_Description__c, Rule_Expression__c,
                   Rule_Service__c, Rule_Type__c, Service__c,
                   (SELECT Id, Name, ConditionIndex__c, Condition_Field__c, DataType__c,
                           Evaluation_Object__c, Is_Cart_Item_Condition__c, Operator__c, Value__c
                    FROM Rule_Conditions__r
                    ORDER BY ConditionIndex__c ASC NULLS LAST, CreatedDate ASC, Id ASC)
            FROM Rule__c
            WHERE Id IN :ruleIds
            WITH USER_MODE
        ];

        if (sourceRules.size() != ruleIds.size()) {
            throw handled('Could not load all rules referenced by copied sections; copy aborted so no rule is lost.');
        }

        List<Rule__c> clonedRules = new List<Rule__c>();
        for (Rule__c srcRule : sourceRules) {
            Rule__c copyRule = new Rule__c(
                Evaluation_Object__c = srcRule.Evaluation_Object__c,
                Rule_Description__c = srcRule.Rule_Description__c,
                Rule_Expression__c = srcRule.Rule_Expression__c,
                Rule_Service__c = srcRule.Rule_Service__c,
                Rule_Type__c = srcRule.Rule_Type__c,
                Service__c = srcRule.Service__c
            );
            clonedRules.add(copyRule);
        }
        insert as user clonedRules;

        List<Rule__c> externalIdUpdates = new List<Rule__c>();
        List<Rule_Condition__c> clonedConditions = new List<Rule_Condition__c>();

        for (Integer i = 0; i < sourceRules.size(); i++) {
            Rule__c srcRule = sourceRules[i];
            Rule__c newRule = clonedRules[i];
            oldToNewRuleId.put(srcRule.Id, newRule.Id);
            outCreatedRuleIds.add(newRule.Id);
            externalIdUpdates.add(new Rule__c(Id = newRule.Id, External_Id__c = newRule.Id));

            if (srcRule.Rule_Conditions__r != null) {
                for (Rule_Condition__c srcCond : srcRule.Rule_Conditions__r) {
                    clonedConditions.add(new Rule_Condition__c(
                        Name = srcCond.Name,
                        Rule__c = newRule.Id,
                        External_Id__c = newRule.Id,
                        ConditionIndex__c = srcCond.ConditionIndex__c,
                        Condition_Field__c = srcCond.Condition_Field__c,
                        DataType__c = srcCond.DataType__c,
                        Evaluation_Object__c = srcCond.Evaluation_Object__c,
                        Is_Cart_Item_Condition__c = srcCond.Is_Cart_Item_Condition__c,
                        Operator__c = srcCond.Operator__c,
                        Value__c = srcCond.Value__c
                    ));
                }
            }
        }

        if (!externalIdUpdates.isEmpty()) {
            update as user externalIdUpdates;
        }
        if (!clonedConditions.isEmpty()) {
            insert as user clonedConditions;
        }
        return oldToNewRuleId;
    }

    // ==================== Section Cloning & Rewrite Helpers ====================

    private static Document_Template_Section__c buildClonedSection(
        Document_Template_Section__c source,
        Id targetTemplateId,
        String newName,
        Decimal sequence,
        Boolean stripRules,
        Map<Id, Id> clonedRuleIdMap,
        Map<String, String> tableRenameMap
    ) {
        Document_Template_Section__c cloned = new Document_Template_Section__c(
            Document_Template__c = targetTemplateId,
            Type__c = source.Type__c,
            Sequence__c = sequence
        );
        applyClonedFields(cloned, source, newName, stripRules, clonedRuleIdMap, tableRenameMap);
        return cloned;
    }

    private static void applyClonedFields(
        Document_Template_Section__c dest,
        Document_Template_Section__c source,
        String newName,
        Boolean stripRules,
        Map<Id, Id> clonedRuleIdMap,
        Map<String, String> tableRenameMap
    ) {
        dest.Name = newName;
        dest.Type__c = source.Type__c;
        dest.Section_Content__c = rewriteTableReferences(source.Section_Content__c, tableRenameMap);
        dest.Section_Details__c = rewriteTableReferences(source.Section_Details__c, tableRenameMap);
        dest.Header_Content__c = rewriteTableReferences(source.Header_Content__c, tableRenameMap);
        dest.Layout_Details__c = rewriteTableReferences(source.Layout_Details__c, tableRenameMap);
        dest.New_Page__c = source.New_Page__c;
        dest.IsActive__c = source.IsActive__c;
        dest.DisplaySectionName__c = source.DisplaySectionName__c;
        dest.IsEditable__c = source.IsEditable__c;
        dest.ChildObject__c = source.ChildObject__c;
        dest.Document_Clause__c = source.Document_Clause__c;

        if (stripRules) {
            dest.RuleId__c = null;
            dest.Section_Visibility_Rule__c = null;
        } else {
            dest.RuleId__c = source.RuleId__c != null ? clonedRuleIdMap.get(source.RuleId__c) : null;
            dest.Section_Visibility_Rule__c = source.Section_Visibility_Rule__c != null
                ? clonedRuleIdMap.get(source.Section_Visibility_Rule__c)
                : null;
            if ((source.RuleId__c != null && dest.RuleId__c == null)
                || (source.Section_Visibility_Rule__c != null && dest.Section_Visibility_Rule__c == null)) {
                throw handled('Failed to link cloned rule to copied section "' + newName + '".');
            }
        }
    }

    private static String rewriteTableReferences(String input, Map<String, String> tableRenameMap) {
        if (String.isBlank(input) || tableRenameMap == null || tableRenameMap.isEmpty()) {
            return input;
        }
        String trimmed = input.trim();
        Boolean isJson = trimmed.startsWith('{') || trimmed.startsWith('[');
        Matcher m = TABLE_EMBED_PATTERN.matcher(input);
        String out = '';
        Integer lastPos = 0;
        while (m.find()) {
            out += input.substring(lastPos, m.start());
            String tokenName = m.group(1);
            String replacementName = tableRenameMap.get(tokenName);
            if (replacementName != null) {
                String formatted = isJson ? jsonStringContents(replacementName) : replacementName;
                out += '##' + formatted + '##';
            } else {
                out += m.group(0);
            }
            lastPos = m.end();
        }
        out += input.substring(lastPos);
        return out;
    }

    private static String jsonStringContents(String raw) {
        if (raw == null) {
            return '';
        }
        String serialized = JSON.serialize(raw);
        return serialized.length() >= 2 ? serialized.substring(1, serialized.length() - 1) : '';
    }

    private static Decimal footerSequenceForTarget(Document_Template_Section__c band, Integer bodyCount) {
        if (band.Sequence__c != null && band.Sequence__c >= bodyCount) {
            return band.Sequence__c;
        }
        return Math.max(99, bodyCount);
    }

    // ==================== Translations Planning (Rule 10) ====================

    private static TranslationPlan planTranslations(
        Id sourceTemplateId,
        Id targetTemplateId,
        List<PlannedUnit> units
    ) {
        TranslationPlan plan = new TranslationPlan();
        Set<String> tokens = extractTranslationTokens(units);
        if (tokens.isEmpty()) {
            return plan;
        }

        List<Translator__c> sourceRows = [
            SELECT Id, Name, FieldValue__c, Language__c, Translated_Value__c
            FROM Translator__c
            WHERE DocumentTemplate__c = :sourceTemplateId
            WITH USER_MODE
            ORDER BY Language__c ASC, FieldValue__c ASC, CreatedDate ASC
        ];
        if (sourceRows.isEmpty()) {
            return plan;
        }

        List<Translator__c> targetRows = [
            SELECT Id, Name, FieldValue__c, Language__c, Translated_Value__c
            FROM Translator__c
            WHERE DocumentTemplate__c = :targetTemplateId
            WITH USER_MODE
        ];

        Map<String, Translator__c> targetByKey = new Map<String, Translator__c>();
        for (Translator__c tr : targetRows) {
            String sourceVal = resolveTranslationSourceVal(tr);
            String key = translationKey(tr.Language__c, sourceVal);
            if (String.isNotBlank(key) && !targetByKey.containsKey(key)) {
                targetByKey.put(key, tr);
            }
        }

        Set<String> plannedKeys = new Set<String>();
        for (Translator__c src : sourceRows) {
            String sourceVal = resolveTranslationSourceVal(src);
            if (String.isBlank(sourceVal) || (!tokens.contains(sourceVal) && !tokens.contains(src.Name == null ? '' : src.Name.trim()))) {
                continue;
            }
            String key = translationKey(src.Language__c, sourceVal);
            if (String.isBlank(key)) {
                continue;
            }

            if (targetByKey.containsKey(key)) {
                Translator__c existing = targetByKey.get(key);
                if (!equalsSafe(normalizeTranslationText(src.Translated_Value__c), normalizeTranslationText(existing.Translated_Value__c))) {
                    plan.conflicts.add(
                        'Translation conflict for "' + sourceVal + '" (' + src.Language__c
                        + '): kept target wording instead of source wording.'
                    );
                }
                continue;
            }

            if (plannedKeys.contains(key)) {
                continue;
            }
            plannedKeys.add(key);

            plan.rowsToInsert.add(new Translator__c(
                Name = String.isNotBlank(src.Name) ? src.Name : sourceVal.left(80),
                DocumentTemplate__c = targetTemplateId,
                FieldValue__c = src.FieldValue__c != null ? src.FieldValue__c : sourceVal,
                Language__c = src.Language__c,
                Translated_Value__c = src.Translated_Value__c
            ));
        }

        return plan;
    }

    private static Set<String> extractTranslationTokens(List<PlannedUnit> units) {
        Set<String> tokens = new Set<String>();
        for (PlannedUnit unit : units) {
            if (!unit.checkItem.willCopy) {
                continue;
            }
            collectTokensFromSection(unit.section, tokens);
            for (Document_Template_Section__c pin : unit.attachedPins) {
                collectTokensFromSection(pin, tokens);
            }
        }
        return tokens;
    }

    private static void collectTokensFromSection(Document_Template_Section__c sec, Set<String> tokens) {
        for (String text : new List<String>{ sec.Section_Content__c, sec.Header_Content__c, sec.Layout_Details__c }) {
            if (String.isBlank(text)) {
                continue;
            }
            Matcher m = TRANSLATION_TOKEN_PATTERN.matcher(text);
            while (m.find()) {
                String tok = m.group(1) == null ? '' : m.group(1).unescapeHtml4().trim();
                if (String.isNotBlank(tok)) {
                    tokens.add(tok);
                }
            }
        }
    }

    private static String resolveTranslationSourceVal(Translator__c tr) {
        if (String.isNotBlank(tr.FieldValue__c)) {
            return tr.FieldValue__c.trim();
        }
        return String.isNotBlank(tr.Name) ? tr.Name.trim() : '';
    }

    private static String translationKey(String language, String sourceVal) {
        if (String.isBlank(language) || String.isBlank(sourceVal)) {
            return null;
        }
        return language.trim().toLowerCase() + '||' + sourceVal.trim();
    }

    private static String normalizeTranslationText(String value) {
        if (value == null) {
            return '';
        }
        return value.replaceAll('<[^>]+>', '').unescapeHtml4().trim();
    }

    // ==================== Ordering, Pins & Preview Helpers (Rule 2) ====================

    private static OrderedSections classifyTemplateSections(List<Document_Template_Section__c> rows) {
        OrderedSections ordered = new OrderedSections();
        List<Document_Template_Section__c> bodyCandidates = new List<Document_Template_Section__c>();

        for (Document_Template_Section__c s : rows) {
            if (s.Type__c == 'Header') {
                if (ordered.headerSection == null) {
                    ordered.headerSection = s;
                }
            } else if (s.Type__c == 'Footer') {
                if (ordered.footerSection == null) {
                    ordered.footerSection = s;
                }
            } else {
                bodyCandidates.add(s);
                if (s.Type__c == 'Table' && String.isNotBlank(s.Name) && !ordered.tablesByName.containsKey(s.Name)) {
                    ordered.tablesByName.put(s.Name, s);
                }
            }
        }

        ordered.allBodyOrdered.addAll(bodyCandidates);

        // Identify pinned vs flowing items and bind attach=='section' pins to the NEXT non-pin body section
        List<String> kinds = new List<String>();
        List<String> attaches = new List<String>();
        for (Document_Template_Section__c b : bodyCandidates) {
            Map<String, Object> layout = parseJsonMap(b.Layout_Details__c);
            String kind = layout != null && layout.get('kind') != null ? String.valueOf(layout.get('kind')) : null;
            String attach = layout != null && layout.get('attach') != null ? String.valueOf(layout.get('attach')) : null;
            kinds.add(kind);
            attaches.add(attach);
        }

        for (Integer i = 0; i < bodyCandidates.size(); i++) {
            Document_Template_Section__c item = bodyCandidates[i];
            if (kinds[i] == 'pinned' && attaches[i] == 'section') {
                Document_Template_Section__c nextBody = null;
                for (Integer j = i + 1; j < bodyCandidates.size(); j++) {
                    if (kinds[j] != 'pinned') {
                        nextBody = bodyCandidates[j];
                        break;
                    }
                }
                if (nextBody != null) {
                    ordered.sectionAttachedPinIds.add(item.Id);
                    List<Document_Template_Section__c> listForOwner = ordered.attachedPinsByOwner.get(nextBody.Id);
                    if (listForOwner == null) {
                        listForOwner = new List<Document_Template_Section__c>();
                        ordered.attachedPinsByOwner.put(nextBody.Id, listForOwner);
                    }
                    listForOwner.add(item);
                    continue;
                }
                // Matches canvasModel.js: orphan trailing section-pin falls back to first-page pin
                attaches[i] = 'first';
            }

            if (kinds[i] == 'pinned') {
                String normalizedAttach = (attaches[i] == 'every') ? 'every' : 'first';
                ordered.groupById.put(item.Id, GROUP_PINNED);
                ordered.pinAttachById.put(item.Id, normalizedAttach);
            } else {
                ordered.groupById.put(item.Id, GROUP_BODY);
            }
            ordered.pickableSections.add(item);
        }

        // Order for picker: Header (if present), body/pinned in canvas order, Footer (if present)
        List<Document_Template_Section__c> combined = new List<Document_Template_Section__c>();
        if (ordered.headerSection != null) {
            ordered.groupById.put(ordered.headerSection.Id, GROUP_HEADER_FOOTER);
            combined.add(ordered.headerSection);
        }
        combined.addAll(ordered.pickableSections);
        if (ordered.footerSection != null) {
            ordered.groupById.put(ordered.footerSection.Id, GROUP_HEADER_FOOTER);
            combined.add(ordered.footerSection);
        }
        ordered.pickableSections = combined;
        return ordered;
    }

    private static List<Document_Template_Section__c> assembleTargetBodyOrder(
        OrderedSections targetOrdered,
        List<Document_Template_Section__c> newPagePins,
        List<Document_Template_Section__c> newBodyWithAttachedPins,
        Id insertAfterSectionId
    ) {
        List<Document_Template_Section__c> result = new List<Document_Template_Section__c>();
        result.addAll(targetOrdered.allBodyOrdered);

        // Page pins go after existing first/every pins at the head of body items (canvasModel.js orderedSectionIds)
        if (!newPagePins.isEmpty()) {
            Integer insertPinIndex = 0;
            while (insertPinIndex < result.size() && targetOrdered.groupById.get(result[insertPinIndex].Id) == GROUP_PINNED) {
                insertPinIndex++;
            }
            List<Document_Template_Section__c> withPins = new List<Document_Template_Section__c>();
            for (Integer i = 0; i < insertPinIndex; i++) {
                withPins.add(result[i]);
            }
            withPins.addAll(newPagePins);
            for (Integer i = insertPinIndex; i < result.size(); i++) {
                withPins.add(result[i]);
            }
            result = withPins;
        }

        if (!newBodyWithAttachedPins.isEmpty()) {
            if (insertAfterSectionId == null) {
                result.addAll(newBodyWithAttachedPins);
            } else {
                Integer afterIdx = -1;
                for (Integer i = 0; i < result.size(); i++) {
                    if (result[i].Id == insertAfterSectionId) {
                        afterIdx = i;
                        break;
                    }
                }
                if (afterIdx < 0) {
                    result.addAll(newBodyWithAttachedPins);
                } else {
                    List<Document_Template_Section__c> spliced = new List<Document_Template_Section__c>();
                    for (Integer i = 0; i <= afterIdx; i++) {
                        spliced.add(result[i]);
                    }
                    spliced.addAll(newBodyWithAttachedPins);
                    for (Integer i = afterIdx + 1; i < result.size(); i++) {
                        spliced.add(result[i]);
                    }
                    result = spliced;
                }
            }
        }
        return result;
    }

    private static void validateInsertAfterSection(Id insertAfterSectionId, OrderedSections targetOrdered) {
        if ((targetOrdered.headerSection != null && targetOrdered.headerSection.Id == insertAfterSectionId)
            || (targetOrdered.footerSection != null && targetOrdered.footerSection.Id == insertAfterSectionId)) {
            throw handled('Cannot insert copied body sections after a Header or Footer; choose a body section or omit insertAfterSectionId.');
        }
        for (Document_Template_Section__c sec : targetOrdered.allBodyOrdered) {
            if (sec.Id == insertAfterSectionId) {
                return;
            }
        }
        throw handled('The specified insertAfterSectionId does not belong to the target template.');
    }

    private static void renumberBodySections(Id templateId) {
        List<Document_Template_Section__c> remaining = [
            SELECT Id, Sequence__c
            FROM Document_Template_Section__c
            WHERE Document_Template__c = :templateId
              AND Type__c != 'Header'
              AND Type__c != 'Footer'
            WITH USER_MODE
            ORDER BY Sequence__c ASC NULLS LAST, CreatedDate ASC, Id ASC
        ];
        List<Document_Template_Section__c> updates = new List<Document_Template_Section__c>();
        for (Integer i = 0; i < remaining.size(); i++) {
            if (remaining[i].Sequence__c != i) {
                updates.add(new Document_Template_Section__c(Id = remaining[i].Id, Sequence__c = i));
            }
        }
        if (!updates.isEmpty()) {
            update as user updates;
        }
    }

    private static String bandCellsHtml(String json) {
        Map<String, Object> band = parseJsonMap(json);
        Object cells = band == null ? null : band.get('sectionsContent');
        String html = '';
        if (cells instanceof List<Object>) {
            for (Object cell : (List<Object>) cells) {
                if (cell instanceof Map<String, Object> && ((Map<String, Object>) cell).get('value') != null) {
                    html += String.valueOf(((Map<String, Object>) cell).get('value'));
                }
            }
        }
        return html;
    }

    private static String buildPreviewHtml(Document_Template_Section__c sec, String sectionGroup, String pinAttach) {
        if (sec.Type__c == 'Related Objects') {
            String unwrapped = ROsectionAutomationController.unwrapHeaderTable(sec.Header_Content__c);
            if (String.isNotBlank(unwrapped)) {
                return unwrapped;
            }
            Map<String, Object> ro = parseJsonMap(sec.Section_Content__c);
            String childObj = ro != null && ro.get('mainChildObject') != null ? String.valueOf(ro.get('mainChildObject')) : sec.ChildObject__c;
            return String.isNotBlank(childObj)
                ? '<p>Related List: ' + childObj.escapeHtml4() + '</p>'
                : '<p>Related List</p>';
        }

        if (sectionGroup == GROUP_PINNED) {
            Map<String, Object> layout = parseJsonMap(sec.Layout_Details__c);
            String label = pinAttach == 'every' ? 'Every Page Pin' : 'First Page Pin';
            if (layout != null && String.isNotBlank((String) layout.get('text'))) {
                return '<p>[' + label + '] ' + String.valueOf(layout.get('text')).escapeHtml4() + '</p>';
            }
            if (layout != null && (layout.get('imageId') != null || layout.get('imageUrl') != null)) {
                return '<p>[' + label + ' Image]</p>';
            }
            return String.isNotBlank(sec.Section_Content__c) ? sec.Section_Content__c : '<p>[' + label + ']</p>';
        }

        Map<String, Object> layout = parseJsonMap(sec.Layout_Details__c);
        if (layout != null && layout.get('kind') == 'space') {
            return '<p>[Vertical Spacer]</p>';
        }

        if (sec.Type__c == 'Header' || sec.Type__c == 'Footer') {
            if (String.isNotBlank(sec.Header_Content__c)) {
                return sec.Header_Content__c;
            }
            if (String.isNotBlank(sec.Section_Content__c) && !sec.Section_Content__c.trim().startsWith('{')) {
                return sec.Section_Content__c;
            }
            String cells = bandCellsHtml(sec.Section_Content__c);
            return String.isNotBlank(cells) ? cells : '<p>This ' + sec.Type__c.toLowerCase() + ' has no text.</p>';
        }

        if (String.isNotBlank(sec.Section_Content__c)) {
            return sec.Section_Content__c;
        }
        if (sec.Document_Clause__c != null && sec.Document_Clause__r != null && String.isNotBlank(sec.Document_Clause__r.Body__c)) {
            return sec.Document_Clause__r.Body__c;
        }
        return '';
    }

    // ==================== Name & Metadata Comparison Helpers ====================

    private static Set<String> collectUsedLowerNames(OrderedSections targetOrdered, List<PlannedUnit> plannedToExcludeSelfCheck) {
        Set<String> used = new Set<String>();
        if (targetOrdered.headerSection != null && String.isNotBlank(targetOrdered.headerSection.Name)) {
            used.add(targetOrdered.headerSection.Name.toLowerCase());
        }
        if (targetOrdered.footerSection != null && String.isNotBlank(targetOrdered.footerSection.Name)) {
            used.add(targetOrdered.footerSection.Name.toLowerCase());
        }
        for (Document_Template_Section__c s : targetOrdered.allBodyOrdered) {
            if (String.isNotBlank(s.Name)) {
                used.add(s.Name.toLowerCase());
            }
        }
        if (plannedToExcludeSelfCheck != null) {
            for (PlannedUnit u : plannedToExcludeSelfCheck) {
                if (u.checkItem != null && u.checkItem.willCopy && String.isNotBlank(u.checkItem.newName)) {
                    used.add(u.checkItem.newName.toLowerCase());
                }
            }
        }
        return used;
    }

    private static String resolveUniqueName(String rawName, Set<String> usedLowerNames) {
        String base = String.isBlank(rawName) ? 'Section' : rawName.trim();
        String initial = base.length() > MAX_SECTION_NAME_LENGTH ? base.left(MAX_SECTION_NAME_LENGTH) : base;
        if (!usedLowerNames.contains(initial.toLowerCase())) {
            return initial;
        }

        Integer counter = 1;
        while (true) {
            String suffix = counter == 1 ? ' (Copy)' : ' (Copy ' + counter + ')';
            Integer maxBaseLen = MAX_SECTION_NAME_LENGTH - suffix.length();
            String prefix = maxBaseLen > 0 ? base.left(maxBaseLen).replaceAll('\\s+$', '') : '';
            String candidate = (String.isBlank(prefix) ? 'Section'.left(Math.max(1, maxBaseLen)) : prefix) + suffix;
            if (candidate.length() > MAX_SECTION_NAME_LENGTH) {
                candidate = candidate.left(MAX_SECTION_NAME_LENGTH);
            }
            if (!usedLowerNames.contains(candidate.toLowerCase())) {
                return candidate;
            }
            counter++;
        }
        return initial;
    }

    private static Set<String> extractTableEmbedNames(List<String> texts) {
        Set<String> names = new Set<String>();
        for (String text : texts) {
            if (String.isBlank(text)) {
                continue;
            }
            Matcher m = TABLE_EMBED_PATTERN.matcher(text);
            while (m.find()) {
                String refName = m.group(1);
                if (String.isNotBlank(refName)) {
                    names.add(refName);
                }
            }
        }
        return names;
    }

    private static Set<String> collectSourceObjectMergeFields(
        PlannedUnit unit,
        String sourceRelatedTo,
        String targetRelatedTo
    ) {
        Set<String> fields = new Set<String>();
        if (String.isBlank(sourceRelatedTo)) {
            return fields;
        }
        List<Document_Template_Section__c> records = new List<Document_Template_Section__c>{ unit.section };
        records.addAll(unit.attachedPins);

        for (Document_Template_Section__c rec : records) {
            for (String text : new List<String>{ rec.Section_Content__c, rec.Header_Content__c, rec.Layout_Details__c }) {
                if (String.isBlank(text)) {
                    continue;
                }
                Matcher m = MERGE_FIELD_PATTERN.matcher(text);
                while (m.find()) {
                    String objName = m.group(1);
                    if (objName != null && objName.equalsIgnoreCase(sourceRelatedTo)) {
                        fields.add(m.group(0));
                    }
                }
            }
        }
        return fields;
    }

    private static void appendPagePropertyWarnings(
        Document_Template__c source,
        Document_Template__c target,
        OrderedSections sourceOrdered,
        OrderedSections targetOrdered,
        Boolean hasHeaderSelected,
        Boolean hasFooterSelected,
        List<String> warnings
    ) {
        Map<String, String> srcSetup = DisplayPDFController.resolvePageSetup(null, null, source.PDF_Page_Properties__c);
        Map<String, String> tgtSetup = DisplayPDFController.resolvePageSetup(null, null, target.PDF_Page_Properties__c);
        if (!equalsIgnoreCaseTrim(srcSetup.get('size'), tgtSetup.get('size'))) {
            warnings.add(
                'Page size differs (source: ' + srcSetup.get('size') + ', target: ' + tgtSetup.get('size')
                + '); Header/Footer layout may wrap differently.'
            );
        }
        if (!equalsIgnoreCaseTrim(srcSetup.get('orientation'), tgtSetup.get('orientation'))) {
            warnings.add(
                'Page orientation differs (source: ' + srcSetup.get('orientation') + ', target: ' + tgtSetup.get('orientation')
                + '); Header/Footer width may differ.'
            );
        }

        if (hasHeaderSelected) {
            String srcH = resolveBandHeight(source.PDF_Page_Properties__c, sourceOrdered.headerSection, true);
            String tgtH = resolveBandHeight(target.PDF_Page_Properties__c, targetOrdered.headerSection, true);
            if (!equalsIgnoreCaseTrim(srcH, tgtH)) {
                warnings.add('Header height differs between source (' + srcH + ') and target (' + tgtH + ').');
            }
        }
        if (hasFooterSelected) {
            String srcF = resolveBandHeight(source.PDF_Page_Properties__c, sourceOrdered.footerSection, false);
            String tgtF = resolveBandHeight(target.PDF_Page_Properties__c, targetOrdered.footerSection, false);
            if (!equalsIgnoreCaseTrim(srcF, tgtF)) {
                warnings.add('Footer height differs between source (' + srcF + ') and target (' + tgtF + ').');
            }
        }
    }

    private static String resolveBandHeight(String pagePropsJson, Document_Template_Section__c bandSection, Boolean isHeader) {
        if (bandSection != null && String.isNotBlank(bandSection.Section_Content__c)) {
            Map<String, Object> bandJson = parseJsonMap(bandSection.Section_Content__c);
            if (bandJson != null && bandJson.get('bandHeightMm') != null) {
                return String.valueOf(bandJson.get('bandHeightMm')) + 'mm';
            }
        }
        Map<String, Object> defaults = parseJsonMap(DefaultPageProperties.JSON_TEXT);
        Map<String, Object> props = parseJsonMap(pagePropsJson);
        // saved page properties keep header heights under headerProperties and the footer height directly on footerProperties
        String key = isHeader ? 'normalHeaders' : 'footerProperties';
        if (isHeader) {
            props = headerPropertiesOf(props);
            defaults = headerPropertiesOf(defaults);
        }
        Object candidate = extractNestedValue(props, key, 'height');
        if (candidate == null && isHeader) {
            candidate = extractNestedValue(props, 'firstPageHeaders', 'height');
        }
        if (candidate == null) {
            candidate = extractNestedValue(defaults, key, 'height');
        }
        return candidate == null ? 'default' : String.valueOf(candidate).trim();
    }

    private static Map<String, Object> headerPropertiesOf(Map<String, Object> props) {
        Object headers = props == null ? null : props.get('headerProperties');
        return headers instanceof Map<String, Object> ? (Map<String, Object>) headers : null;
    }

    private static Object extractNestedValue(Map<String, Object> root, String outerKey, String innerKey) {
        if (root == null || !(root.get(outerKey) instanceof Map<String, Object>)) {
            return null;
        }
        return ((Map<String, Object>) root.get(outerKey)).get(innerKey);
    }

    private static Boolean currencySettingsEqual(String leftJson, String rightJson) {
        if (equalsSafe(leftJson, rightJson)) {
            return true;
        }
        Object lObj = parseJsonAny(leftJson);
        Object rObj = parseJsonAny(rightJson);
        if (lObj != null && rObj != null) {
            return JSON.serialize(lObj) == JSON.serialize(rObj);
        }
        return String.isBlank(leftJson) && String.isBlank(rightJson);
    }

    // ==================== Undo Token Integrity & Hash Helpers (Rule 12) ====================

    private static ReplacedBandSnapshot capturePreReplaceSnapshot(Document_Template_Section__c existing, String bandType) {
        ReplacedBandSnapshot snap = new ReplacedBandSnapshot();
        snap.id = String.valueOf(existing.Id);
        snap.bandType = bandType;
        snap.origName = existing.Name;
        snap.origContent = existing.Section_Content__c;
        snap.origDetails = existing.Section_Details__c;
        snap.origHeaderContent = existing.Header_Content__c;
        snap.origNewPage = existing.New_Page__c == true;
        snap.origActive = existing.IsActive__c == true;
        snap.origDisplayName = existing.DisplaySectionName__c == true;
        snap.origEditable = existing.IsEditable__c == true;
        snap.origChildObj = existing.ChildObject__c;
        snap.origClauseId = existing.Document_Clause__c != null ? String.valueOf(existing.Document_Clause__c) : null;
        snap.origLayout = existing.Layout_Details__c;
        snap.origRuleId = existing.RuleId__c != null ? String.valueOf(existing.RuleId__c) : null;
        snap.origVisRuleId = existing.Section_Visibility_Rule__c != null ? String.valueOf(existing.Section_Visibility_Rule__c) : null;
        snap.origSeq = existing.Sequence__c;
        return snap;
    }

    private static Document_Template_Section__c restoreBandFromSnapshot(ReplacedBandSnapshot snap) {
        return new Document_Template_Section__c(
            Id = (Id) snap.id,
            Name = snap.origName,
            Section_Content__c = snap.origContent,
            Section_Details__c = snap.origDetails,
            Header_Content__c = snap.origHeaderContent,
            New_Page__c = snap.origNewPage == true,
            IsActive__c = snap.origActive == true,
            DisplaySectionName__c = snap.origDisplayName == true,
            IsEditable__c = snap.origEditable == true,
            ChildObject__c = snap.origChildObj,
            Document_Clause__c = String.isNotBlank(snap.origClauseId) ? (Id) snap.origClauseId : null,
            Layout_Details__c = snap.origLayout,
            RuleId__c = String.isNotBlank(snap.origRuleId) ? (Id) snap.origRuleId : null,
            Section_Visibility_Rule__c = String.isNotBlank(snap.origVisRuleId) ? (Id) snap.origVisRuleId : null,
            Sequence__c = snap.origSeq
        );
    }

    private static String computeSectionHash(Document_Template_Section__c sec) {
        List<String> parts = new List<String>{
            String.valueOf(sec.Id),
            String.valueOf(sec.Document_Template__c),
            nullToEmpty(sec.Name),
            nullToEmpty(sec.Type__c),
            sec.Sequence__c == null ? '' : String.valueOf(sec.Sequence__c),
            nullToEmpty(sec.Section_Content__c),
            nullToEmpty(sec.Section_Details__c),
            nullToEmpty(sec.Header_Content__c),
            nullToEmpty(sec.Layout_Details__c),
            String.valueOf(sec.New_Page__c == true),
            String.valueOf(sec.IsActive__c == true),
            String.valueOf(sec.DisplaySectionName__c == true),
            String.valueOf(sec.IsEditable__c == true),
            nullToEmpty(sec.ChildObject__c),
            sec.Document_Clause__c == null ? '' : String.valueOf(sec.Document_Clause__c),
            sec.RuleId__c == null ? '' : String.valueOf(sec.RuleId__c),
            sec.Section_Visibility_Rule__c == null ? '' : String.valueOf(sec.Section_Visibility_Rule__c)
        };
        Blob digest = Crypto.generateDigest('SHA-256', Blob.valueOf(String.join(parts, '\u001f')));
        return EncodingUtil.base64Encode(digest);
    }

    @TestVisible
    private static String signUndoPayload(UndoPayload payload) {
        String encoded = EncodingUtil.base64Encode(Blob.valueOf(JSON.serialize(payload)));
        String mac = EncodingUtil.base64Encode(
            Crypto.generateMac('hmacSHA256', Blob.valueOf(encoded), undoSigningKey())
        );
        return encoded + '.' + mac;
    }

    private static UndoPayload parseAndVerifyUndoToken(String token) {
        if (String.isBlank(token) || !token.contains('.')) {
            throw handled('Invalid undo token.');
        }
        List<String> parts = token.split('\\.', 2);
        if (parts.size() != 2 || String.isBlank(parts[0]) || String.isBlank(parts[1])) {
            throw handled('Invalid undo token format.');
        }
        String expectedMac = EncodingUtil.base64Encode(
            Crypto.generateMac('hmacSHA256', Blob.valueOf(parts[0]), undoSigningKey())
        );
        if (parts[1] != expectedMac) {
            throw handled('Undo token verification failed.');
        }
        UndoPayload payload;
        try {
            payload = (UndoPayload) JSON.deserialize(EncodingUtil.base64Decode(parts[0]).toString(), UndoPayload.class);
        } catch (Exception ex) {
            throw handled('Malformed undo token payload.');
        }
        if (payload == null || payload.v != 1 || String.isBlank(payload.tgt)
            || payload.uid != String.valueOf(UserInfo.getUserId())
            || payload.org != String.valueOf(UserInfo.getOrganizationId())) {
            throw handled('Undo token is not valid for the current user or organization.');
        }
        return payload;
    }

    private static Blob undoSigningKey() {
        String material = String.valueOf(UserInfo.getOrganizationId()) + '|' + String.valueOf(UserInfo.getUserId()) + '|' + TOKEN_HMAC_CONTEXT;
        return Crypto.generateDigest('SHA-256', Blob.valueOf(material));
    }

    // ==================== Query & Utility Helpers ====================

    private static Document_Template__c queryTemplateOrThrow(Id templateId, String notFoundMessage) {
        List<Document_Template__c> rows = [
            SELECT Id, Name, Related_To_Type__c, IsActive__c, Previously_Active__c,
                   ClassId__c, FlowId__c, Currency_Settings__c, PDF_Page_Properties__c
            FROM Document_Template__c
            WHERE Id = :templateId
            WITH USER_MODE
            LIMIT 1
        ];
        if (rows.isEmpty()) {
            throw handled(notFoundMessage);
        }
        return rows[0];
    }

    private static List<Document_Template_Section__c> queryTemplateSections(Id templateId) {
        return [
            SELECT Id, Name, Document_Template__c, Type__c, Sequence__c,
                   Section_Content__c, Section_Details__c, Header_Content__c, Layout_Details__c,
                   New_Page__c, IsActive__c, DisplaySectionName__c, IsEditable__c, ChildObject__c,
                   Document_Clause__c, Document_Clause__r.Name, Document_Clause__r.Body__c,
                   RuleId__c, Section_Visibility_Rule__c,
                   CreatedById, LastModifiedDate
            FROM Document_Template_Section__c
            WHERE Document_Template__c = :templateId
            WITH USER_MODE
            ORDER BY Sequence__c ASC NULLS LAST, CreatedDate ASC, Id ASC
        ];
    }

    private static List<Document_Template_Section__c> querySectionsByIds(Set<Id> sectionIds) {
        if (sectionIds == null || sectionIds.isEmpty()) {
            return new List<Document_Template_Section__c>();
        }
        return [
            SELECT Id, Name, Document_Template__c, Type__c, Sequence__c,
                   Section_Content__c, Section_Details__c, Header_Content__c, Layout_Details__c,
                   New_Page__c, IsActive__c, DisplaySectionName__c, IsEditable__c, ChildObject__c,
                   Document_Clause__c, Document_Clause__r.Name, Document_Clause__r.Body__c,
                   RuleId__c, Section_Visibility_Rule__c,
                   CreatedById, LastModifiedDate
            FROM Document_Template_Section__c
            WHERE Id IN :sectionIds
            WITH USER_MODE
        ];
    }

    private static CopyOptions normalizeOptions(CopyOptions options) {
        CopyOptions opts = options == null ? new CopyOptions() : options;
        if (opts.copyTranslations == null) {
            opts.copyTranslations = true;
        }
        if (opts.acknowledged == null) {
            opts.acknowledged = false;
        }
        if (opts.replaceHeader == null) {
            opts.replaceHeader = false;
        }
        if (opts.replaceFooter == null) {
            opts.replaceFooter = false;
        }
        return opts;
    }

    private static String buildBlockedCopyError(CheckResult res) {
        for (SectionCheckResult scr : res.sections) {
            if (scr.status == STATUS_BLOCKED && !scr.messages.isEmpty()) {
                return 'Cannot copy "' + scr.name + '": ' + String.join(scr.messages, ' ');
            }
        }
        if (!res.templateWarnings.isEmpty()) {
            return res.templateWarnings[res.templateWarnings.size() - 1];
        }
        return 'Copy cannot proceed because one or more sections require attention or acknowledgement.';
    }

    private static void markAttention(SectionCheckResult item) {
        if (item.status != STATUS_BLOCKED) {
            item.status = STATUS_ATTENTION;
        }
    }

    private static Schema.DescribeSObjectResult resolveSObjectDescribe(String objectApiName) {
        if (String.isBlank(objectApiName)) {
            return null;
        }
        Schema.SObjectType sType = Schema.getGlobalDescribe().get(objectApiName.trim());
        if (sType == null) {
            sType = Schema.getGlobalDescribe().get(objectApiName.trim().toLowerCase());
        }
        return sType == null ? null : sType.getDescribe();
    }

    private static Map<String, Object> parseJsonMap(String raw) {
        Object parsed = parseJsonAny(raw);
        return parsed instanceof Map<String, Object> ? (Map<String, Object>) parsed : null;
    }

    private static Object parseJsonAny(String raw) {
        if (String.isBlank(raw)) {
            return null;
        }
        String trimmed = raw.trim();
        if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
            return null;
        }
        try {
            return JSON.deserializeUntyped(trimmed);
        } catch (Exception ignored) {
            return null;
        }
    }

    private static Set<Id> parseIdSet(List<UndoSectionRecord> recs) {
        Set<Id> ids = new Set<Id>();
        if (recs == null) {
            return ids;
        }
        for (UndoSectionRecord rec : recs) {
            if (rec != null && String.isNotBlank(rec.id)) {
                ids.add((Id) rec.id);
            }
        }
        return ids;
    }

    private static Set<Id> parseIdListToSet(List<String> rawIds) {
        Set<Id> ids = new Set<Id>();
        if (rawIds == null) {
            return ids;
        }
        for (String raw : rawIds) {
            if (String.isNotBlank(raw)) {
                ids.add((Id) raw);
            }
        }
        return ids;
    }

    private static Boolean equalsSafe(String a, String b) {
        String left = a == null ? '' : a.trim();
        String right = b == null ? '' : b.trim();
        return left == right;
    }

    private static Boolean equalsIgnoreCaseTrim(String a, String b) {
        String left = a == null ? '' : a.trim();
        String right = b == null ? '' : b.trim();
        return left.equalsIgnoreCase(right);
    }

    private static String nullToEmpty(String s) {
        return s == null ? '' : s;
    }

    private static AuraHandledException handled(Exception ex) {
        String msg = ex.getMessage();
        AuraHandledException ahe = new AuraHandledException(msg);
        ahe.setMessage(msg);
        return ahe;
    }

    private static AuraHandledException handled(String message) {
        AuraHandledException ahe = new AuraHandledException(message);
        ahe.setMessage(message);
        return ahe;
    }
}
