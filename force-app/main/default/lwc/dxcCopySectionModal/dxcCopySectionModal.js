import { api } from 'lwc';
import LightningModal from 'lightning/modal';
import listTemplates from '@salesforce/apex/DxcCopySectionController.listTemplates';
import listSections from '@salesforce/apex/DxcCopySectionController.listSections';
import checkCopy from '@salesforce/apex/DxcCopySectionController.checkSections';
import copySections from '@salesforce/apex/DxcCopySectionController.copySections';

const GROUP_DEFS = [
    { key: 'body', label: 'Sections' },
    { key: 'header-footer', label: 'Header and footer' },
    { key: 'pinned', label: 'Pinned on the page' }
];

const HEADER_FOOTER_MODE_OPTIONS = [
    { label: 'Keep existing', value: 'keep' },
    { label: 'Replace with copied', value: 'replace' }
];

function reduceError(err) {
    if (!err) {
        return 'Something went wrong.';
    }
    if (typeof err === 'string') {
        return err;
    }
    if (err.body && typeof err.body.message === 'string') {
        return err.body.message;
    }
    if (Array.isArray(err.body)) {
        const msg = err.body.map(item => item && item.message).filter(Boolean).join('; ');
        if (msg) {
            return msg;
        }
    }
    if (typeof err.message === 'string') {
        return err.message;
    }
    return 'Something went wrong.';
}

function statusMeta(status) {
    if (status === 'READY') {
        return { label: 'Ready', cardCss: 'check-card status-ready', badgeCss: 'badge-pill badge-ready' };
    }
    if (status === 'ATTENTION') {
        return { label: 'Needs attention', cardCss: 'check-card status-attention', badgeCss: 'badge-pill badge-attention' };
    }
    return { label: 'Will not work there', cardCss: 'check-card status-blocked', badgeCss: 'badge-pill badge-blocked' };
}

const TYPE_LABELS = { Context: 'Text', Clause: 'Clause', Table: 'Table', 'Related Objects': 'Related list' };

export default class DxcCopySectionModal extends LightningModal {
    @api mode = 'addFrom';
    @api currentTemplate = {};
    @api sourceSectionId = null;
    @api targetSections = [];

    step = 'choose';
    busy = false;
    errorMessage = '';

    templates = [];
    selectedOtherTemplateId = '';
    pickableSections = [];
    selectedIds = new Set();
    highlightedId = '';
    insertAfterSectionId = '';

    step2Order = [];
    step2ResultsById = {};
    cardChecked = {};
    activeCheck = null;
    targetHeaderConflict = false;
    targetFooterConflict = false;
    sawCrossObjectOrAck = false;

    @api hideTranslations = false; // the admin switched translation tools off; matching translations are still copied
    copyTranslations = true;
    acknowledged = false;
    headerMode = 'keep';
    footerMode = 'keep';

    shownError = '';

    renderedCallback() {
        // coming Back to step 1 builds the "Put them" box again: the real combobox can come up empty when its value is set
        // before it has taken its options, so set the kept choice again once it is on the page
        const position = this.template.querySelector('.position-combobox');
        if (position && position.value !== this.insertAfterSectionId) {
            position.value = this.insertAfterSectionId;
        }
        // the message sits at the top of a scrolling window: bring it into view when it appears
        if (this.errorMessage !== this.shownError) {
            this.shownError = this.errorMessage;
            const box = this.template.querySelector('.modal-error');
            if (box && typeof box.scrollIntoView === 'function') {
                box.scrollIntoView({ block: 'nearest' });
            }
        }
    }

    connectedCallback() {
        this.loadInitialData();
    }

    async loadInitialData() {
        this.busy = true;
        this.errorMessage = '';
        try {
            const list = await listTemplates();
            this.templates = Array.isArray(list) ? list : [];

            if (this.isCopyToMode && this.currentTemplate && this.currentTemplate.id) {
                await this.loadSectionsForTemplate(this.currentTemplate.id, this.sourceSectionId);
            }
        } catch (err) {
            this.errorMessage = reduceError(err);
        } finally {
            this.busy = false;
        }
    }

    async loadSectionsForTemplate(templateId, preselectId = null) {
        if (!templateId) {
            this.pickableSections = [];
            this.selectedIds = new Set();
            this.highlightedId = '';
            return;
        }
        const items = await listSections({ templateId });
        this.pickableSections = Array.isArray(items) ? items : [];
        const nextSelected = new Set();
        if (preselectId && this.pickableSections.some(item => item.id === preselectId)) {
            nextSelected.add(preselectId);
            this.highlightedId = preselectId;
        } else {
            this.highlightedId = this.pickableSections.length ? this.pickableSections[0].id : '';
        }
        this.selectedIds = nextSelected;
    }

    get isCopyToMode() {
        return this.mode === 'copyTo';
    }

    get isAddFromMode() {
        return !this.isCopyToMode;
    }

    get isChooseStep() {
        return this.step === 'choose';
    }

    get isCheckStep() {
        return this.step === 'check';
    }

    get showSpinner() {
        return this.busy;
    }

    get modalTitle() {
        return this.isCopyToMode ? 'Copy to another template' : 'Add from another template';
    }

    get stepChooseClass() {
        return this.isChooseStep ? 'step-pill active' : 'step-pill';
    }

    get stepCheckClass() {
        return this.isCheckStep ? 'step-pill active' : 'step-pill';
    }

    get templatePickerLabel() {
        return this.isCopyToMode ? 'Copy to template' : 'Copy from template';
    }

    get templatePickerPlaceholder() {
        return this.isCopyToMode ? 'Choose a draft template...' : 'Choose a template to copy from...';
    }

    get currentTemplateId() {
        return this.currentTemplate && this.currentTemplate.id ? this.currentTemplate.id : '';
    }

    get eligibleTemplates() {
        const curId = this.currentTemplateId;
        return this.templates.filter(t => {
            if (!t || t.id === curId) {
                return false;
            }
            if (this.isCopyToMode) {
                return !t.locked && t.canBeTarget !== false;
            }
            return t.canBeSource !== false;
        });
    }

    get noEligibleTargetTemplates() {
        return this.isCopyToMode && !this.busy && this.eligibleTemplates.length === 0;
    }

    get templateOptions() {
        return this.eligibleTemplates.map(t => {
            const parts = [
                t.relatedTo || null,
                t.versionNumber != null ? `v${t.versionNumber}` : null,
                typeof t.sectionCount === 'number' ? `${t.sectionCount} section${t.sectionCount === 1 ? '' : 's'}` : null
            ].filter(Boolean);
            return {
                label: parts.length ? `${t.name} (${parts.join(', ')})` : t.name,
                value: t.id
            };
        });
    }

    get showSectionPicker() {
        return this.isCopyToMode || Boolean(this.selectedOtherTemplateId);
    }

    get hasSections() {
        return this.pickableSections.length > 0;
    }

    get targetHasHeader() {
        if (this.currentTemplate && typeof this.currentTemplate.hasHeader === 'boolean') {
            return this.currentTemplate.hasHeader;
        }
        return Array.isArray(this.targetSections) && this.targetSections.some(s => s && s.type === 'Header');
    }

    get targetHasFooter() {
        if (this.currentTemplate && typeof this.currentTemplate.hasFooter === 'boolean') {
            return this.currentTemplate.hasFooter;
        }
        return Array.isArray(this.targetSections) && this.targetSections.some(s => s && s.type === 'Footer');
    }

    get groupedSections() {
        return GROUP_DEFS
            .map(group => {
                const items = this.pickableSections
                    .filter(item => (item.sectionGroup || 'body') === group.key)
                    .map(item => {
                        const selected = this.selectedIds.has(item.id);
                        const highlighted = item.id === this.highlightedId;
                        return {
                            ...item,
                            selected,
                            rowClass: highlighted ? 'pick-row sel' : 'pick-row',
                            sublabel: this.buildPickSublabel(item)
                        };
                    });
                return {
                    key: group.key,
                    label: group.label,
                    items
                };
            })
            .filter(group => group.items.length > 0);
    }

    buildPickSublabel(item) {
        const notes = [];
        const typeLabel = TYPE_LABELS[item.type];
        if (typeLabel && item.sectionGroup === 'body') {
            notes.push(typeLabel);
        }
        if (item.hasRule) {
            notes.push('Has a rule');
        }
        if (item.pinAttach === 'first') {
            notes.push('First page');
        } else if (item.pinAttach === 'every') {
            notes.push('Every page');
        }
        if (item.attachedPinCount > 0) {
            notes.push(`+${item.attachedPinCount} pinned`);
        }
        if (this.isAddFromMode && item.sectionGroup === 'header-footer') {
            if ((item.type === 'Header' && this.targetHasHeader) || (item.type === 'Footer' && this.targetHasFooter)) {
                notes.push('You already have one');
            }
        }
        return notes.join(' \u00B7 ');
    }

    get highlightedItem() {
        if (!this.highlightedId) {
            return null;
        }
        return this.pickableSections.find(item => item.id === this.highlightedId) || null;
    }

    get previewHeaderLabel() {
        const item = this.highlightedItem;
        return item ? `Preview: ${item.name}` : 'Preview';
    }

    get highlightedPreviewHtml() {
        const item = this.highlightedItem;
        return item && item.previewHtml ? item.previewHtml : '';
    }

    get hasHighlightedPreview() {
        return Boolean(this.highlightedPreviewHtml && this.highlightedPreviewHtml.trim());
    }

    get emptyPreviewText() {
        return this.highlightedItem
            ? 'No preview available for this section.'
            : 'Select a section to see a preview.';
    }

    get positionOptions() {
        const opts = [{ label: 'At the end of the template', value: '' }];
        if (Array.isArray(this.targetSections)) {
            this.targetSections
                .filter(s => s && s.sectionId && s.type !== 'Header' && s.type !== 'Footer')
                .forEach(s => {
                    opts.push({
                        label: `After "${s.name}"`,
                        value: s.sectionId
                    });
                });
        }
        return opts;
    }

    get selectedCount() {
        return this.selectedIds.size;
    }

    get nextButtonLabel() {
        return `Next: check (${this.selectedCount})`;
    }

    get headerChoiceLabel() {
        return this.bandChoiceLabel('header');
    }

    get footerChoiceLabel() {
        return this.bandChoiceLabel('footer');
    }

    bandChoiceLabel(band) {
        const owner = this.isCopyToMode ? `"${this.targetTemplateName}"` : 'This template';
        return `${owner} already has a ${band}`;
    }

    get nextDisabled() {
        return this.busy || !this.selectedOtherTemplateId || this.selectedCount === 0;
    }

    get sourceTemplateId() {
        return this.isCopyToMode ? this.currentTemplateId : this.selectedOtherTemplateId;
    }

    get targetTemplateId() {
        return this.isCopyToMode ? this.selectedOtherTemplateId : this.currentTemplateId;
    }

    get otherTemplateSummary() {
        return this.templates.find(t => t.id === this.selectedOtherTemplateId) || null;
    }

    get sourceTemplateName() {
        if (this.activeCheck && this.activeCheck.sourceTemplateName) {
            return this.activeCheck.sourceTemplateName;
        }
        return this.isCopyToMode
            ? (this.currentTemplate.name || 'Current template')
            : (this.otherTemplateSummary ? this.otherTemplateSummary.name : '');
    }

    get targetTemplateName() {
        if (this.activeCheck && this.activeCheck.targetTemplateName) {
            return this.activeCheck.targetTemplateName;
        }
        return this.isCopyToMode
            ? (this.otherTemplateSummary ? this.otherTemplateSummary.name : '')
            : (this.currentTemplate.name || 'Current template');
    }

    get sourceRelatedTo() {
        if (this.activeCheck && this.activeCheck.sourceRelatedTo) {
            return this.activeCheck.sourceRelatedTo;
        }
        return this.isCopyToMode
            ? (this.currentTemplate.relatedTo || '')
            : (this.otherTemplateSummary ? this.otherTemplateSummary.relatedTo || '' : '');
    }

    get targetRelatedTo() {
        if (this.activeCheck && this.activeCheck.targetRelatedTo) {
            return this.activeCheck.targetRelatedTo;
        }
        return this.isCopyToMode
            ? (this.otherTemplateSummary ? this.otherTemplateSummary.relatedTo || '' : '')
            : (this.currentTemplate.relatedTo || '');
    }

    get checkSummaryText() {
        const src = this.sourceRelatedTo ? `${this.sourceTemplateName} (${this.sourceRelatedTo})` : this.sourceTemplateName;
        const tgt = this.targetRelatedTo ? `${this.targetTemplateName} (${this.targetRelatedTo})` : this.targetTemplateName;
        return `From "${src}" to "${tgt}"`;
    }

    get templateWarnings() {
        const list = this.activeCheck && Array.isArray(this.activeCheck.templateWarnings)
            ? this.activeCheck.templateWarnings
            : [];
        return list.map((text, idx) => ({ key: `warn-${idx}`, text }));
    }

    get hasTemplateWarnings() {
        return this.templateWarnings.length > 0;
    }

    get translationConflictItems() {
        const list = this.activeCheck && Array.isArray(this.activeCheck.translationConflicts)
            ? this.activeCheck.translationConflicts
            : [];
        return list.map((text, idx) => ({ key: `tr-${idx}`, text }));
    }

    get hasTranslationConflicts() {
        return this.translationConflictItems.length > 0;
    }

    get headerFooterModeOptions() {
        return HEADER_FOOTER_MODE_OPTIONS;
    }

    get tickedSectionIds() {
        return this.step2Order.filter(id => Boolean(this.cardChecked[id]));
    }

    get step2Cards() {
        return this.step2Order
            .map(id => {
                const scr = this.step2ResultsById[id];
                if (!scr) {
                    return null;
                }
                const meta = statusMeta(scr.status);
                const checked = Boolean(this.cardChecked[id]) && !scr.hardBlocked;
                const notes = [];
                if (scr.renamed && scr.newName) {
                    notes.push(`Will become "${scr.newName}"`);
                }
                if (scr.autoIncluded && scr.autoIncludedReason) {
                    notes.push(scr.autoIncludedReason);
                }
                if (scr.attachedPinCount > 0) {
                    notes.push(`Includes ${scr.attachedPinCount} pinned item(s)`);
                }
                const messages = Array.isArray(scr.messages) ? scr.messages : [];
                return {
                    ...scr,
                    checked,
                    checkboxDisabled: this.busy || Boolean(scr.hardBlocked),
                    cardClass: meta.cardCss,
                    badgeClass: meta.badgeCss,
                    statusLabel: meta.label,
                    subline: notes.join(' \u00B7 '),
                    hasMessages: messages.length > 0,
                    messageItems: messages.map((text, idx) => ({ key: `${id}-m-${idx}`, text }))
                };
            })
            .filter(Boolean);
    }

    get isTickedHeader() {
        return this.step2Cards.some(c => c.checked && c.type === 'Header');
    }

    get isTickedFooter() {
        return this.step2Cards.some(c => c.checked && c.type === 'Footer');
    }

    get showHeaderOption() {
        return this.targetHeaderConflict && this.isTickedHeader;
    }

    get showFooterOption() {
        return this.targetFooterConflict && this.isTickedFooter;
    }

    get showTranslationOptions() {
        return !this.hideTranslations;
    }
    get translationsLabel() {
        const count = this.activeCheck && typeof this.activeCheck.translationsToAddCount === 'number'
            ? this.activeCheck.translationsToAddCount
            : null;
        return count !== null ? `Copy matching translations (${count} to add)` : 'Copy matching translations';
    }

    get isCrossObject() {
        return Boolean(this.activeCheck && this.activeCheck.crossObject) || this.sawCrossObjectOrAck;
    }

    get showAcknowledgement() {
        return this.isCrossObject || Boolean(this.activeCheck && this.activeCheck.requiresAcknowledgement);
    }

    get acknowledgementLabel() {
        const srcObj = this.sourceRelatedTo || 'the source object';
        const tgtObj = this.targetRelatedTo || 'this object';
        return `This template is for ${tgtObj}, not ${srcObj}. I have read the warnings above.`;
    }

    get currentCopyOptions() {
        return {
            copyTranslations: this.copyTranslations,
            acknowledged: this.acknowledged,
            replaceHeader: this.headerMode === 'replace',
            replaceFooter: this.footerMode === 'replace'
        };
    }

    get copyableCount() {
        if (!this.activeCheck || !Array.isArray(this.activeCheck.sections)) {
            return 0;
        }
        return this.activeCheck.sections.filter(scr => scr.willCopy).length;
    }

    get copyButtonLabel() {
        const count = this.copyableCount;
        return `Copy ${count} section${count === 1 ? '' : 's'}`;
    }

    get acknowledgementMissing() {
        const needsAck = this.showAcknowledgement && (
            Boolean(this.activeCheck && this.activeCheck.requiresAcknowledgement) ||
            Boolean(this.activeCheck && this.activeCheck.crossObject)
        );
        return needsAck && !this.acknowledged;
    }

    get copyDisabled() {
        return this.busy
            || !this.activeCheck
            || !this.activeCheck.canCopy
            || this.copyableCount === 0
            || this.acknowledgementMissing;
    }

    async handleTemplateChange(event) {
        const templateId = event.detail.value;
        this.selectedOtherTemplateId = templateId;
        this.errorMessage = '';
        if (!this.isAddFromMode) {
            return;
        }
        this.busy = true;
        try {
            await this.loadSectionsForTemplate(templateId);
        } catch (err) {
            this.errorMessage = reduceError(err);
        } finally {
            this.busy = false;
        }
    }

    handleCheckboxClick(event) {
        event.stopPropagation();
    }

    handleHighlightPick(event) {
        const id = event.currentTarget.dataset.id;
        if (id) {
            this.highlightedId = id;
        }
    }

    handleTogglePick(event) {
        const id = event.target.dataset.id;
        const checked = event.target.checked;
        if (!id) {
            return;
        }
        const next = new Set(this.selectedIds);
        if (checked) {
            next.add(id);
        } else {
            next.delete(id);
        }
        this.selectedIds = next;
        this.highlightedId = id;
        this.errorMessage = '';
    }

    handlePositionChange(event) {
        this.insertAfterSectionId = event.detail.value || '';
    }

    async handleGoToCheck() {
        if (this.nextDisabled) {
            return;
        }
        this.busy = true;
        this.errorMessage = '';
        this.acknowledged = false;
        this.copyTranslations = true;
        this.headerMode = 'keep';
        this.footerMode = 'keep';
        this.targetHeaderConflict = this.isAddFromMode ? this.targetHasHeader : false;
        this.targetFooterConflict = this.isAddFromMode ? this.targetHasFooter : false;
        this.sawCrossObjectOrAck = false;

        try {
            const chosenIds = Array.from(this.selectedIds);
            const initialResult = await checkCopy({
                sourceTemplateId: this.sourceTemplateId,
                targetTemplateId: this.targetTemplateId,
                sectionIds: chosenIds,
                optionsJson: JSON.stringify(this.currentCopyOptions)
            });

            const order = [];
            const byId = {};
            const checkedMap = {};

            const initialSections = Array.isArray(initialResult && initialResult.sections)
                ? initialResult.sections
                : [];

            initialSections.forEach(scr => {
                order.push(scr.sectionId);
                byId[scr.sectionId] = scr;
                // Hard-blocked cannot be ticked; blocked-until-acknowledged start unticked
                checkedMap[scr.sectionId] = !scr.hardBlocked && scr.status !== 'BLOCKED';
                if (scr.type === 'Header' && !scr.hardBlocked && !scr.willCopy) {
                    this.targetHeaderConflict = true;
                }
                if (scr.type === 'Footer' && !scr.hardBlocked && !scr.willCopy) {
                    this.targetFooterConflict = true;
                }
                if (scr.requiresAcknowledgement) {
                    this.sawCrossObjectOrAck = true;
                }
            });

            if (initialResult && (initialResult.crossObject || initialResult.requiresAcknowledgement)) {
                this.sawCrossObjectOrAck = true;
            }

            this.step2Order = order;
            this.step2ResultsById = byId;
            this.cardChecked = checkedMap;
            this.activeCheck = initialResult;
            this.step = 'check';

            // If blocked sections were excluded from initial ticks, re-run check for the ticked subset
            const ticked = this.tickedSectionIds;
            if (ticked.length === 0) {
                this.activeCheck = {
                    ...initialResult,
                    canCopy: false,
                    sections: []
                };
            } else if (ticked.length < order.length) {
                await this.runActiveCheck(ticked);
            }
        } catch (err) {
            this.errorMessage = reduceError(err);
        } finally {
            this.busy = false;
        }
    }

    async runActiveCheck(explicitIds = null) {
        const idsToCheck = explicitIds || this.tickedSectionIds;
        if (idsToCheck.length === 0) {
            if (this.activeCheck) {
                this.activeCheck = {
                    ...this.activeCheck,
                    canCopy: false,
                    translationsToAddCount: 0,
                    templateWarnings: [],
                    translationConflicts: [],
                    sections: []
                };
            }
            return;
        }

        const result = await checkCopy({
            sourceTemplateId: this.sourceTemplateId,
            targetTemplateId: this.targetTemplateId,
            sectionIds: idsToCheck,
            optionsJson: JSON.stringify(this.currentCopyOptions)
        });

        const nextById = { ...this.step2ResultsById };
        const nextOrder = [...this.step2Order];
        const nextChecked = { ...this.cardChecked };
        const returnedSections = Array.isArray(result && result.sections) ? result.sections : [];

        returnedSections.forEach(scr => {
            nextById[scr.sectionId] = scr;
            if (!nextOrder.includes(scr.sectionId)) {
                nextOrder.push(scr.sectionId);
                nextChecked[scr.sectionId] = !scr.hardBlocked && scr.status !== 'BLOCKED';
            }
            if (scr.hardBlocked) {
                nextChecked[scr.sectionId] = false;
            }
            if (!this.currentCopyOptions.replaceHeader && scr.type === 'Header' && !scr.hardBlocked && !scr.willCopy) {
                this.targetHeaderConflict = true;
            }
            if (!this.currentCopyOptions.replaceFooter && scr.type === 'Footer' && !scr.hardBlocked && !scr.willCopy) {
                this.targetFooterConflict = true;
            }
            if (scr.requiresAcknowledgement) {
                this.sawCrossObjectOrAck = true;
            }
        });

        if (result && (result.crossObject || result.requiresAcknowledgement)) {
            this.sawCrossObjectOrAck = true;
        }

        this.step2Order = nextOrder;
        this.step2ResultsById = nextById;
        this.cardChecked = nextChecked;
        this.activeCheck = result;
    }

    async recheckAfterChange() {
        this.busy = true;
        this.errorMessage = '';
        try {
            await this.runActiveCheck();
        } catch (err) {
            this.errorMessage = reduceError(err);
        } finally {
            this.busy = false;
        }
    }

    handleToggleStep2Card(event) {
        if (this.busy) {
            return;
        }
        const id = event.target.dataset.id;
        const checked = event.target.checked;
        if (!id) {
            return;
        }
        const scr = this.step2ResultsById[id];
        if (scr && scr.hardBlocked) {
            return;
        }
        this.cardChecked = {
            ...this.cardChecked,
            [id]: checked
        };
        this.recheckAfterChange();
    }

    handleToggleTranslations(event) {
        if (this.busy) {
            return;
        }
        this.copyTranslations = Boolean(event.detail.checked);
        this.recheckAfterChange();
    }

    handleToggleAcknowledgement(event) {
        if (this.busy) {
            return;
        }
        this.acknowledged = Boolean(event.detail.checked);
        this.recheckAfterChange();
    }

    handleHeaderModeChange(event) {
        if (this.busy) {
            return;
        }
        this.headerMode = event.detail.value;
        this.recheckAfterChange();
    }

    handleFooterModeChange(event) {
        if (this.busy) {
            return;
        }
        this.footerMode = event.detail.value;
        this.recheckAfterChange();
    }

    handleBack() {
        if (this.busy) {
            return;
        }
        this.step = 'choose';
        this.errorMessage = '';
    }

    handleCancel() {
        if (this.busy) {
            return;
        }
        this.close(null);
    }

    async handleCopy() {
        if (this.copyDisabled) {
            return;
        }
        const sectionIds = this.tickedSectionIds;
        if (sectionIds.length === 0) {
            return;
        }

        this.busy = true;
        this.errorMessage = '';
        try {
            const copyResult = await copySections({
                sourceTemplateId: this.sourceTemplateId,
                targetTemplateId: this.targetTemplateId,
                sectionIds,
                insertAfterSectionId: this.isAddFromMode && this.insertAfterSectionId
                    ? this.insertAfterSectionId
                    : null,
                optionsJson: JSON.stringify(this.currentCopyOptions)
            });
            this.close({
                mode: this.mode,
                copyResult,
                sourceTemplateName: this.sourceTemplateName,
                targetTemplateName: this.targetTemplateName
            });
        } catch (err) {
            this.errorMessage = reduceError(err);
        } finally {
            this.busy = false;
        }
    }
}
