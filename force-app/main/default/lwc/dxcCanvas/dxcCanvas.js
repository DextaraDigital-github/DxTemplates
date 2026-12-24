// PROOF OF CONCEPT: the canvas designer in LWC (folder canvas/, never packaged). It reads existing templates, edits canvas items through their
// existing controllers, and saves translations to Translator__c. The PDF popup (dxcCanvasPreview) uses the product's PDF engine.
import { LightningElement, wire } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import LightningConfirm from 'lightning/confirm';
import getTemplates from '@salesforce/apex/DxcCanvasController.getTemplates';
import getCanvas from '@salesforce/apex/DxcCanvasController.getCanvas';
import getMissingFonts from '@salesforce/apex/DxFontController.getMissingFonts';
import getLivePreviewForLanguage from '@salesforce/apex/DxcCanvasController.getLivePreviewForLanguage';
import getAllUserLanguages from '@salesforce/apex/LanguageTranslatorClass.getAllUserLanguages';
import DxcCanvasPreview from 'c/dxcCanvasPreview';
import DxcTranslations from 'c/dxcTranslations';
import DxcTemplateDetails from 'c/dxcTemplateDetails';
import DxcTemplateClone from 'c/dxcTemplateClone';
import DxcTemplateNew from 'c/dxcTemplateNew';
import DxcTemplateHome from 'c/dxcTemplateHome';
import DxcPageSettings from 'c/dxcPageSettings';
import DxcWatermark from 'c/dxcWatermark';
import DxcSectionFilter from 'c/dxcSectionFilter';
import DxcCopySectionModal from 'c/dxcCopySectionModal';
import DxcAdminSettings from 'c/dxcAdminSettings';
import getFeatures from '@salesforce/apex/DxAdminController.getFeatures';
import activateTemplate from '@salesforce/apex/SaveDocumentTemplate.activateTemplate';
import { askPictureSharing, activateReviewed, sharingWarning } from 'c/dxPictureSharing';
import deleteTemplate from '@salesforce/apex/SaveDocumentTemplate.deleteTemplate';
import deletetemplate from '@salesforce/apex/SaveDocumentTemplatesection.deletetemplate';
import saveItem from '@salesforce/apex/DxcCanvasLayoutController.saveItem';
import deleteItem from '@salesforce/apex/DxcCanvasLayoutController.deleteItem';
import saveBandPins from '@salesforce/apex/DxcCanvasLayoutController.saveBandPins';
import saveSequences from '@salesforce/apex/SaveDocumentTemplatesection.saveDocumentTemplateSectionSequences';
import duplicateSection from '@salesforce/apex/DxcCopySectionController.duplicate';
import undoCopy from '@salesforce/apex/DxcCopySectionController.undo';
import markTemplate from '@salesforce/apex/DxBuilderController.markTemplate';
import {
    PAPER, MM_PX, SIZE, sheetPinBounds, pageBodyBounds, buildModel, refreshSections, layoutSignature, savePlan, orderedSectionIds, moveBlock, SPACE, spaceBlock, addSpaceBlock, addTextBlock, removeBlock, updateBlock, addPinned, updatePinned, movePinOnSheet, findTargetBlock, syncPinsToSheet, resolvePinsForSave, setPinImage, sizeAfterChange, resetPinSize, removePinned, previewPayload,
    startsNewPage, ZOOM, zoomFor, stepZoom, pinStyle, draggedTo, watermarkView, mergedBandCellMap, printablePageWidthPx, fitTablesToPageWidth
} from './canvasModel';

const ZOOM_LEVELS = [0.5, 0.75, 1, 1.5].filter(level => level >= ZOOM.min && level <= ZOOM.max);

const ATTACH_LABELS = { auto: 'Section (automatic)', first: 'First page', every: 'Every page' };
const PIN_LABELS = { ...ATTACH_LABELS, section: 'Section (automatic)', header: 'Header', footer: 'Footer' };
const HEADER_MODE_NOTES = { all: 'Header: all pages', first: 'Header: first page only', notFirst: 'Header: all pages except the first' };
const IMAGE_FORMATS = ['.png', '.jpg', '.jpeg', '.gif'];
const BELOW_SCREEN_PX = 40; // room kept under the screen for the Lightning utility bar (the page's own 12px padding is taken back by the host's negative margin)
const VIEW_STORAGE_KEY = 'dxcCanvas.view';
const RECENT_STORAGE_KEY = 'dxc.recentTemplates'; // ids of the templates this user opened last, newest first, in this browser
const RECENT_MAX = 6;
const LIVE_RECORD_STORAGE_PREFIX = 'dxcCanvas.liveRecord.';
const TOOLBAR_HEADROOM_PX = 32; // unzoomed space above a selected block so its on-page toolbar is not clipped
const POPOVER_MARGIN_PX = 8;
const POPOVER_GAP_PX = 6;
const POPOVER_MIN_WIDTH_PX = 280;
const POPOVER_DEFAULT_WIDTH_PX = 300;
const POPOVER_DEFAULT_HEIGHT_PX = 240;

function translationWords(data, model) {
    const sources = [
        ...(data && data.sections ? data.sections.map(section => section.content || '') : []),
        ...(model ? model.blocks.map(block => block.text || '') : []),
        ...(model ? model.pinned.map(pin => pin.text || '') : [])
    ];
    const words = new Set();
    sources.forEach(source => {
        const decoded = String(source).replace(/&lt;/g, '<').replace(/&gt;/g, '>');
        const tokens = decoded.matchAll(/<<([^<>]+)>>/g);
        for (const token of tokens) {
            const word = token[1].trim();
            if (word) {
                words.add(word);
            }
        }
    });
    return [...words];
}

const clampPopoverPos = (rect, width, height, viewportWidth, viewportHeight) => {
    const popWidth = Math.max(POPOVER_MIN_WIDTH_PX, width || POPOVER_DEFAULT_WIDTH_PX);
    const popHeight = height || POPOVER_DEFAULT_HEIGHT_PX;
    let left = rect.left;
    if (left + popWidth > viewportWidth - POPOVER_MARGIN_PX) {
        const rightEdge = rect.right !== undefined ? rect.right : rect.left + (rect.width || 0);
        left = rightEdge - popWidth;
    }
    left = Math.max(POPOVER_MARGIN_PX, Math.min(viewportWidth - popWidth - POPOVER_MARGIN_PX, left));

    let top = rect.bottom + POPOVER_GAP_PX;
    if (top + popHeight > viewportHeight - POPOVER_MARGIN_PX) {
        top = rect.top - popHeight - POPOVER_GAP_PX;
    }
    top = Math.max(POPOVER_MARGIN_PX, Math.min(viewportHeight - popHeight - POPOVER_MARGIN_PX, top));
    return { top: Math.round(top), left: Math.round(left) };
};

const reason = error => (error && error.body && error.body.message) || (error && error.message) || String(error);
const fieldValue = (event, field) => (field === 'keepRatio'
    ? (event.detail && event.detail.checked !== undefined ? event.detail.checked : event.target.checked)
    : (event.detail && event.detail.value !== undefined ? event.detail.value : event.target.value));

// Scrolls the panel (to centre el) only when el is not already fully visible in it. Only the panel moves:
// el.scrollIntoView would also scroll the Salesforce page and push the canvas toolbar out of view.
const scrollIfNotVisible = (el, container) => {
    if (!el || !el.getBoundingClientRect || !container || !container.getBoundingClientRect) {
        return;
    }
    const bounds = container.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    if ((bounds.width > 0 || bounds.height > 0) && rect.top >= bounds.top && rect.bottom <= bounds.bottom) {
        return;
    }
    const top = (container.scrollTop || 0) + rect.top - bounds.top - (bounds.height - rect.height) / 2;
    container.scrollTop = Math.max(0, top);
};

const LOCKED_NOTE = 'A template that is or was active is read-only. Make a new version with Save as.';

export default class DxcCanvas extends LightningElement {
    templates = [];
    templateId;
    data;
    model;
    selectedKey;
    pendingSelectSectionId;
    pendingSelectKey;
    scrollToKey;
    highlightKey;
    highlightKeys = new Set();
    highlightTimer;
    copyBanner;
    recordId; // the record of the last preview
    languageOptions = [];
    previewLanguage = 'en_US';

    get previewLanguageLabel() {
        const option = (this.languageOptions || []).find(item => item.value === this.previewLanguage);
        return option ? option.label : this.previewLanguage;
    }

    // the box is narrow, so hovering shows the whole language name
    get previewLanguageTitle() {
        return `Preview language: ${this.previewLanguageLabel}`;
    }
    error;
    busy = false;
    activePinPopover;
    pinPopoverPos = { top: 80, left: 80 };
    pinToolbarBelow = false;
    zoomMode = 'fit';
    middleWidth = 0;
    height;
    fullScreen = false;
    viewMode = 'content';
    watermarkFallback = false;
    pendingPinSync; // 'all' after template load, 'section' after block reorder/reload
    draggingPinKey;
    editingOptions;
    editorDirty = false;
    savedScrollTop = 0;
    savedFullScreen = false;
    pendingRestoreScroll = false;
    pendingResetScroll = false;
    pinRatios = {}; // pin key -> naturalWidth / naturalHeight, kept out of saved model
    written = new WeakMap(); // element -> the HTML put into it
    livePopoverOpen = false;
    livePendingRecordId;
    liveBusy = false;
    liveRequestSeq = 0;
    liveValues; // display-only merged values for the active live record; never included in model or layoutSignature
    editingTextKey;
    textEditedWhileLive = false;
    markedTemplates = new Set();
    markingTemplates = new Set();

    async markTemplateSaved(templateId) {
        if (!templateId || this.markedTemplates.has(templateId) || this.markingTemplates.has(templateId)) {
            return;
        }
        this.markingTemplates.add(templateId);
        try {
            await markTemplate({ templateId });
            this.markedTemplates.add(templateId);
        } catch (e) {
            // A mark failure must not fail the save; leave unmarked so the next save retries.
        } finally {
            this.markingTemplates.delete(templateId);
        }
    }

    @wire(getTemplates)
    wiredTemplates({ data, error }) {
        if (data) {
            this.templates = data;
            this.landOnFirstList();
        } else if (error) {
            this.error = reason(error);
        }
    }

    @wire(getAllUserLanguages)
    wiredLanguages({ data, error }) {
        if (data) {
            this.languageOptions = data;
            if (!data.some(option => option.value === this.previewLanguage) && data.length) {
                this.previewLanguage = data[0].value;
            }
        } else if (error) {
            this.error = reason(error);
        }
    }

    addMenuOpen = false;
    zoomMenuOpen = false;
    drawerOpen = false;
    drawerTop = '0px';
    landed = false; // the first list of templates has arrived and it is known whether to open one or show the start screen
    recentIds = [];

    // admin switches: translation tools are shown unless switched off; the admin button only for DxTemplates administrators
    isAdmin = false;
    showTranslationTools = true;
    async loadFeatures() {
        let features;
        try {
            features = await getFeatures();
        } catch (e) {
            return; // the builder works without the switches
        }
        this.isAdmin = !!features && features.isAdmin === true;
        this.showTranslationTools = !features || features.translationsEnabled !== false;
    }
    handleAdmin = async () => {
        const result = await DxcAdminSettings.open({ label: 'Admin settings', size: 'large' });
        if (result && result.openFonts) {
            this.handleStartFonts();
        }
        await this.loadFeatures();
        await this.checkFonts(this.templateId);
    };

    connectedCallback() {
        this.loadFeatures();
        this.recentIds = this.readRecent();
        this.onResize = () => this.measure();
        this.onKeyDown = event => {
            if (event.key === 'Escape') {
                if (this.drawerOpen && !this.showStart) {
                    this.drawerOpen = false;
                }
                if (this.activePinPopover) {
                    this.activePinPopover = undefined;
                }
                if (this.addMenuOpen) {
                    this.addMenuOpen = false;
                }
                if (this.zoomMenuOpen) {
                    this.zoomMenuOpen = false;
                }
                if (this.livePopoverOpen) {
                    this.livePopoverOpen = false;
                }
            }
        };
        // A click outside an open menu or popover closes it. The click path (event.composedPath) cannot be read here: Salesforce's security layer throws on it, so nothing ever closed.
        // Instead: note what was open before the click, let the click inside our own elements mark itself (markInside), and close what was left unmarked once the click has finished.
        this.onWindowClick = () => {
            const wasOpen = { pin: !!this.activePinPopover, menu: this.addMenuOpen, zoom: this.zoomMenuOpen, live: this.livePopoverOpen, drawer: this.drawerOpen && !this.showStart };
            if (!wasOpen.pin && !wasOpen.menu && !wasOpen.zoom && !wasOpen.live && !wasOpen.drawer) {
                return;
            }
            this._insideClicks = new Set();
            setTimeout(() => {
                const inside = this._insideClicks || new Set();
                // The Pinned to combobox draws its dropdown in its own inner parts, so a mouse click there never marks itself; focus in the popover also counts as inside.
                if (wasOpen.pin && !inside.has('pin') && !this.pinFocusInside()) {
                    this.activePinPopover = undefined;
                }
                if (wasOpen.menu && !inside.has('menu')) {
                    this.addMenuOpen = false;
                }
                if (wasOpen.zoom && !inside.has('zoom')) {
                    this.zoomMenuOpen = false;
                }
                // The record search box (lightning-record-picker) draws its own inner parts, so a mouse click in it never marks itself; focus in the popover also counts as inside.
                if (wasOpen.live && !inside.has('live') && !this.liveFocusInside()) {
                    this.livePopoverOpen = false;
                }
                if (wasOpen.drawer && !inside.has('drawer')) {
                    this.drawerOpen = false;
                }
            }, 0);
        };
        window.addEventListener('resize', this.onResize);
        window.addEventListener('keydown', this.onKeyDown);
        // capture phase: a click inside the page can be stopped before it bubbles up to the window, and the menus and popovers must still close
        window.addEventListener('click', this.onWindowClick, true);
        try {
            const savedView = window.localStorage.getItem(VIEW_STORAGE_KEY);
            if (savedView === 'list' || savedView === 'content') {
                this.viewMode = savedView;
            }
        } catch (e) {
            // Ignore storage access errors in restricted browsers.
        }
    }
    disconnectedCallback() {
        window.removeEventListener('resize', this.onResize);
        window.removeEventListener('keydown', this.onKeyDown);
        window.removeEventListener('click', this.onWindowClick, true);
        if (this.observer) {
            this.observer.disconnect();
        }
        if (this.highlightTimer) {
            clearTimeout(this.highlightTimer);
            this.highlightTimer = undefined;
        }
        this.stopDragging();
    }

    get templateOptions() {
        return this.templates.map(t => ({ value: t.id, label: `(v${t.versionNumber || 1}) ${t.name} · ${t.relatedTo}` }));
    }
    get selectedTemplateTitle() {
        const current = (this.data && this.data.template && this.data.template.id === this.templateId && this.data.template)
            || this.templates.find(t => t.id === this.templateId);
        return current ? current.name : '';
    }
    // ----- the Templates drawer: one button shows the current template and opens the list -----
    get pickLabel() {
        const current = this.templateOptions.find(option => option.value === this.templateId);
        return current ? current.label : 'Choose a template';
    }
    get pickLabelClass() {
        return this.templateId && this.templateOptions.some(option => option.value === this.templateId) ? 'pick-label' : 'pick-label pick-placeholder';
    }
    get pickTitle() {
        return this.selectedTemplateTitle || 'Choose a template: search, create, import and export';
    }
    get drawerExpanded() {
        return this.drawerOpen ? 'true' : 'false';
    }
    handleToggleDrawer() {
        if (!this.drawerOpen) {
            const bar = this.template.querySelector('.bar');
            this.drawerTop = bar ? `${bar.offsetTop + bar.offsetHeight}px` : '0px';
            this.activePinPopover = undefined;
            this.addMenuOpen = false;
            this.zoomMenuOpen = false;
            this.livePopoverOpen = false;
        }
        this.drawerOpen = !this.drawerOpen;
    }
    handleDrawerClose() {
        this.drawerOpen = false;
    }
    async handleDrawerSelect(event) {
        const nextId = event.detail.id;
        if (!(await this.confirmLeaveTemplate())) {
            return undefined;
        }
        this.drawerOpen = false;
        return this.loadTemplate(nextId);
    }
    handleDrawerNew() {
        this.drawerOpen = false;
        return this.handleNewTemplate();
    }
    handleDrawerFull() {
        this.drawerOpen = false;
        return this.handleTemplateHome();
    }
    // ----- the start screen: shown while no template is open, with the list beside it -----
    get showStart() {
        return this.landed && !this.templateId;
    }
    readRecent() {
        try {
            const parsed = JSON.parse(window.localStorage.getItem(RECENT_STORAGE_KEY) || '[]');
            return Array.isArray(parsed) ? parsed.filter(id => typeof id === 'string').slice(0, RECENT_MAX) : [];
        } catch (e) {
            return []; // storage can be blocked or hold something else
        }
    }
    rememberTemplate(id) {
        this.recentIds = [id, ...this.recentIds.filter(known => known !== id)].slice(0, RECENT_MAX);
        try {
            window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(this.recentIds));
        } catch (e) {
            // Ignore storage access errors in restricted browsers.
        }
    }
    // first visit (or the last template is gone): the start screen with the list open; otherwise the last template opens by itself
    landOnFirstList() {
        if (this.landed) {
            return;
        }
        this.landed = true;
        const last = this.recentIds.find(id => this.templates.some(template => template.id === id));
        if (last) {
            this.loadTemplate(last);
            return;
        }
        this.drawerOpen = true;
        Promise.resolve().then(() => {
            const bar = this.template.querySelector('.bar');
            this.drawerTop = bar ? `${bar.offsetTop + bar.offsetHeight}px` : '0px';
        });
    }
    // the Fonts library opens in place of the start screen
    fontsOpen = false;
    get showFonts() {
        return this.fontsOpen;
    }
    get showModelArea() {
        return !!this.model && !this.fontsOpen;
    }
    get showStartScreen() {
        return this.showStart && !this.fontsOpen;
    }
    handleStartFonts() {
        this.fontsOpen = true;
        this.drawerOpen = false;
    }
    handleFontsBack() {
        this.fontsOpen = false;
        this.checkFonts(this.templateId);
    }
    handleStartNew() {
        return this.handleNewTemplate();
    }
    async handleStartImport() {
        if (!this.drawerOpen) {
            this.handleToggleDrawer();
            await Promise.resolve();
        }
        const drawer = this.template.querySelector('c-dxc-template-drawer');
        if (drawer) {
            drawer.startImport();
        }
    }
    handleDrawerListed(event) {
        this.templates = [...event.detail.templates];
    }
    get templateLimitReached() {
        return this.templates.length >= 500;
    }

    handlePreviewLanguageChange(event) {
        this.previewLanguage = event.detail.value;
        if (this.isLiveActive) {
            this.fetchLivePreview(this.liveValues.recordId);
        }
    }

    handleTranslations = async () => {
        const template = (this.data && this.data.template) || this.templates.find(item => item.id === this.templateId);
        if (!template || !this.templateId) {
            this.error = 'Choose a template before editing translations.';
            return;
        }
        const result = await DxcTranslations.open({
            label: 'Translations',
            size: 'large',
            templateId: this.templateId,
            relatedTo: template.relatedTo,
            previewLanguage: this.previewLanguage,
            sourceWords: translationWords(this.data, this.model)
        });
        if (result && result.saved) {
            this.markTemplateSaved(this.templateId);
        }
        if (result && result.language) {
            this.previewLanguage = result.language;
            if (this.isLiveActive) {
                await this.fetchLivePreview(this.liveValues.recordId);
            }
        }
    };

    // fonts the open template asks for that the PDF cannot use
    missingFonts = [];
    async checkFonts(templateId) {
        if (!templateId) {
            return;
        }
        let names;
        try {
            names = await getMissingFonts({ templateId });
        } catch (e) {
            names = []; // only a warning: the builder works without it
        }
        if (templateId === this.templateId) {
            this.missingFonts = Array.isArray(names) ? names : [];
        }
    }
    get showFontWarnings() {
        return !!this.model && !this.fontsOpen && this.missingFonts.length > 0;
    }

    async loadTemplate(templateId, { selectSectionId, highlightSectionIds } = {}) {
        this.fontsOpen = false;
        const switchingTemplate = this.templateId && this.templateId !== templateId;
        this.templateId = templateId;
        this.busy = true;
        this.error = undefined;
        if (switchingTemplate) {
            this.copyBanner = undefined;
            this.missingFonts = [];
        }
        if (this.isEditing) {
            this.fullScreen = !!this.savedFullScreen;
        }
        this.savedFullScreen = false;
        this.editingOptions = undefined;
        this.editorDirty = false;
        this.savedScrollTop = 0;
        this.pendingRestoreScroll = false;
        this.pendingResetScroll = !selectSectionId && !this.pendingSelectSectionId && !this.pendingSelectKey;
        this.selectedKey = undefined;
        this.scrollToKey = undefined;
        this.highlightKey = undefined;
        this.highlightKeys = new Set();
        this.recordId = undefined;
        this.pinRatios = {};
        this.watermarkFallback = false;
        this.activePinPopover = undefined;
        this.pinToolbarBelow = false;
        this.editingTextKey = undefined;
        this.textEditedWhileLive = false;
        this.clearLivePreview();
        this.livePendingRecordId = this.readSavedLiveRecord(templateId);
        try {
            this.data = await getCanvas({ templateId });
            this.checkFonts(templateId);
            this.model = buildModel(this.data.sections, this.data.pageSetup);
            this.baseline = layoutSignature(this.model);
            this.pendingPinSync = 'all';
            this.listTemplate(this.data.template);
            this.rememberTemplate(templateId);
            const items = [...this.model.blocks, ...this.model.pinned];
            const highlightIdSet = Array.isArray(highlightSectionIds) ? new Set(highlightSectionIds.filter(Boolean)) : new Set();
            const highlightedItemKeys = items.filter(i => i.sectionId && highlightIdSet.has(i.sectionId)).map(i => i.key);
            if (selectSectionId || highlightedItemKeys.length) {
                const match = (selectSectionId && items.find(i => i.sectionId === selectSectionId))
                    || items.find(i => i.sectionId && highlightIdSet.has(i.sectionId));
                if (match) {
                    this.selectedKey = match.key;
                    this.followKey(match.key, highlightedItemKeys);
                } else if (highlightedItemKeys.length) {
                    this.followKey(highlightedItemKeys[0], highlightedItemKeys);
                }
            } else if (this.pendingSelectSectionId !== undefined || this.pendingSelectKey !== undefined) {
                this.applyPendingSelection();
            }
            // Refresh baseline after any successful server reload when there are no unsaved layout items.
            this.refreshBaseline();
            if (this.isLiveActive) {
                await this.fetchLivePreview(this.liveValues.recordId);
            }
        } catch (e) {
            this.error = reason(e);
            this.data = undefined;
            this.model = undefined;
        } finally {
            this.pendingSelectSectionId = undefined;
            this.pendingSelectKey = undefined;
            this.busy = false;
        }
    }

    // The list of templates in the combobox follows what is changed here (it is read once, as it is cached).
    listTemplate(info) {
        const known = this.templates.some(t => t.id === info.id);
        const before = known ? this.templates.find(t => t.id === info.id) : undefined;
        const entry = { id: info.id, name: info.name, relatedTo: info.relatedTo, versionNumber: info.versionNumber, active: info.active, lastModified: (before && before.lastModified) || new Date().toISOString() };
        const list = known ? this.templates.map(t => (t.id === info.id ? entry : t)) : [...this.templates, entry];
        this.templates = list.sort((a, b) => a.name.localeCompare(b.name) || (a.versionNumber || 0) - (b.versionNumber || 0));
    }

    // ----- what the page shows -----
    get headerCells() {
        return this.model.page.header;
    }
    get footerCells() {
        return this.model.page.footer;
    }
    get headerStyle() {
        const page = this.model.page;
        return `height:${page.top}; margin:0 ${page.right} 0 ${page.left};`;
    }
    get headerInnerStyle() {
        return `height:${this.model.page.top}; overflow:hidden;`;
    }
    get footerStyle() {
        const page = this.model.page;
        return `height:${page.bottom}; margin:0 ${page.right} 0 ${page.left};`;
    }
    get sheetStyle() {
        const page = this.model.page;
        return `margin:0 ${page.right} 0 ${page.left};`;
    }
    get blocks() {
        const locked = this.layoutLocked;
        const last = this.model.blocks.length - 1;
        const draggedPin = this.draggingPinKey ? this.model.pinned.find(p => p.key === this.draggingPinKey) : null;
        const dragTargetKey = draggedPin ? this.pinTargetBlockKey(draggedPin) : null;
        const live = this.liveValues;
        return this.model.blocks.map((b, index) => {
            const isFollowed = b.key === this.highlightKey || (this.highlightKeys && this.highlightKeys.has(b.key));
            const selectedCss = b.key === this.selectedKey
                ? (isFollowed ? 'block selected follow' : 'block selected')
                : (isFollowed ? 'block follow' : 'block');
            const targetCss = b.key === dragTargetKey ? `${selectedCss} pin-target` : selectedCss;
            const liveHidden = !!(live && b.sectionId && live.hiddenIds.has(b.sectionId));
            const isHidden = !!(b.hidden || liveHidden);
            const isEditingText = b.type === 'Text' && this.editingTextKey === b.key;
            const canCopyOrDuplicate = b.type !== 'Header' && b.type !== 'Footer';
            return {
                ...b,
                index,
                typeLabel: b.type === 'Context' ? 'Text' : b.type,
                selected: b.key === this.selectedKey,
                isFollowed,
                isText: b.type === 'Text',
                isSpace: b.type === 'Space',
                spaceStyle: b.type === 'Space' ? `height: ${b.heightMm * MM_PX}px;` : '',
                spaceLabel: b.type === 'Space' ? `Space ${b.heightMm} mm` : '',
                isEditingText,
                showLiveText: b.type === 'Text' && !!live && !isEditingText && live.texts[b.key] !== undefined,
                liveHidden,
                canEdit: !!b.sectionId && b.type !== 'Text' && b.type !== 'Space',
                canHide: !!b.sectionId,
                canCopyOrDuplicate,
                hideLabel: b.hidden ? 'Show' : 'Hide',
                hideTitle: b.hidden ? 'Show this section in the preview again' : 'Leave this section out of the preview',
                hideVariant: b.hidden ? 'brand' : 'border',
                breaks: startsNewPage(b),
                css: isHidden ? `${targetCss} hidden` : targetCss,
                outlineCss: b.key === this.selectedKey ? 'item selected' : 'item',
                outlineFilterTitle: b.filterExpression || 'Visibility filter applied',
                moveUpDisabled: locked || index === 0,
                moveDownDisabled: locked || index === last,
                moveUpTitle: locked ? 'Active templates cannot be changed' : 'Move up',
                moveDownTitle: locked ? 'Active templates cannot be changed' : 'Move down',
                filterVariant: b.hasFilter ? 'brand' : 'border',
                filterDisabled: !b.sectionId,
                filterTitle: !b.sectionId
                    ? 'Save the layout before adding a visibility filter'
                    : b.hasFilter && b.filterExpression
                        ? `Visibility filter: ${b.filterExpression}`
                        : 'Visibility filter(s)',
                duplicateDisabled: locked,
                duplicateTitle: locked ? LOCKED_NOTE : 'Duplicate this section below',
                copyToDisabled: false,
                copyToTitle: 'Copy to another template',
                deleteDisabled: locked,
                deleteTitle: locked ? 'Active templates cannot be changed' : 'Delete section'
            };
        });
    }
    pinBand(pin) {
        if (!pin || !this.model) {
            return null;
        }
        const bounds = pageBodyBounds(this.model.page);
        const y = pin.sheetYMm !== undefined && pin.sheetYMm !== null
            ? pin.sheetYMm
            : (pin.attach === 'header' ? (pin.yMm ?? 0) : pin.attach === 'footer' ? bounds.footerTopMm + (pin.yMm ?? 0) : bounds.textAreaTopMm + (pin.yMm ?? 0));
        if (this.model.page.headerSection && bounds.headerBottomMm > 0 && y < bounds.headerBottomMm - 0.01) {
            return 'header';
        }
        if (this.model.page.footerSection && y >= bounds.footerTopMm - 0.01) {
            return 'footer';
        }
        return null;
    }
    get headerPins() {
        return this.model.pinned.filter(p => this.pinBand(p) === 'header').map(p => this.pinView(p, 'header'));
    }
    get footerPins() {
        return this.model.pinned.filter(p => this.pinBand(p) === 'footer').map(p => this.pinView(p, 'footer'));
    }
    get bodyPins() {
        // A pin fixed to a section goes with it: when the live record hides that section, the PDF leaves its pins out too.
        return this.model.pinned.filter(p => !this.pinBand(p) && !this.pinOfLiveHiddenSection(p)).map(p => this.pinView(p));
    }
    // Rows for the List view table: flowing blocks (1-based) followed by pinned items.
    get listRows() {
        if (!this.model) {
            return [];
        }
        const blockRows = this.blocks.map((b, index) => ({
            key: b.key,
            position: index + 1,
            name: b.name,
            typeLabel: b.isText ? 'Text block' : b.typeLabel,
            startsNewPage: b.breaks,
            hasFilter: !!b.hasFilter,
            filterTitle: b.outlineFilterTitle,
            details: b.type === 'Related Objects' ? (b.relatedObject || '') : '',
            isBlock: true,
            isPin: false,
            canEdit: !!b.sectionId && !b.isText && !b.isSpace,
            canCopyOrDuplicate: b.canCopyOrDuplicate,
            css: b.key === this.selectedKey
                ? (b.isFollowed ? 'list-row selected follow' : 'list-row selected')
                : (b.isFollowed ? 'list-row follow' : 'list-row'),
            moveUpDisabled: b.moveUpDisabled,
            moveDownDisabled: b.moveDownDisabled,
            moveUpTitle: b.moveUpTitle,
            moveDownTitle: b.moveDownTitle,
            filterVariant: b.filterVariant,
            filterDisabled: b.filterDisabled,
            filterTitleBtn: b.filterTitle,
            duplicateDisabled: b.duplicateDisabled,
            duplicateTitle: b.duplicateTitle,
            copyToDisabled: b.copyToDisabled,
            copyToTitle: b.copyToTitle,
            deleteDisabled: b.deleteDisabled,
            deleteTitle: b.deleteTitle
        }));
        const pinRows = this.model.pinned.map(p => {
            const target = p.attach === 'section' ? this.model.blocks.find(b => b.key === p.blockKey) : null;
            const attachText = p.attach === 'section'
                ? (target ? `With ${target.name}` : PIN_LABELS.section)
                : PIN_LABELS[p.attach];
            const pinFollowed = p.key === this.highlightKey || (this.highlightKeys && this.highlightKeys.has(p.key));
            return {
                key: p.key,
                position: '',
                name: p.text || (p.imageId ? 'Pinned image' : 'Pinned item'),
                typeLabel: 'Pinned item',
                startsNewPage: false,
                hasFilter: false,
                filterTitle: '',
                details: p.imageId ? `${attachText} · Image` : attachText,
                isBlock: false,
                isPin: true,
                canEdit: true,
                css: p.key === this.selectedKey
                    ? (pinFollowed ? 'list-row selected follow' : 'list-row selected')
                    : (pinFollowed ? 'list-row follow' : 'list-row')
            };
        });
        return [...blockRows, ...pinRows];
    }
    pinOfLiveHiddenSection(p) {
        const live = this.liveValues;
        if (!live || p.attach !== 'section' || !p.blockKey) { return false; }
        const block = this.model.blocks.find(b => b.key === p.blockKey);
        return !!(block && block.sectionId && live.hiddenIds.has(block.sectionId));
    }
    pinView(p, band = null) {
        const heightStyle = p.heightMm != null ? `${p.heightMm}mm` : 'auto';
        let style;
        if (band) {
            const bounds = pageBodyBounds(this.model.page);
            const leftPx = parseFloat(this.model.page.left) || 0;
            const x = p.sheetXMm !== undefined && p.sheetXMm !== null ? p.sheetXMm : (p.xMm ?? 0);
            const y = p.sheetYMm !== undefined && p.sheetYMm !== null
                ? p.sheetYMm
                : (band === 'footer' ? bounds.footerTopMm + (p.yMm ?? 0) : (p.yMm ?? 0));
            const topMm = band === 'footer' ? y - bounds.footerTopMm : y;
            style = `left:${Math.round(x * MM_PX - leftPx)}px; top:${Math.round(topMm * MM_PX)}px; width:${Math.round(p.widthMm * MM_PX)}px;`;
        } else {
            style = pinStyle(p);
        }
        const pinFollowed = p.key === this.highlightKey || (this.highlightKeys && this.highlightKeys.has(p.key));
        return {
            ...p,
            selected: p.key === this.selectedKey,
            showLiveText: !!(this.liveValues && p.text && this.liveValues.texts[p.key] !== undefined),
            label: PIN_LABELS[band || p.attach] || PIN_LABELS.auto,
            css: p.key === this.selectedKey
                ? (pinFollowed ? 'pin selected follow' : 'pin selected')
                : (pinFollowed ? 'pin follow' : 'pin'),
            style,
            imageUrl: p.imageId ? `/sfc/servlet.shepherd/version/download/${p.imageId}` : null,
            imageStyle: `width:${p.widthMm}mm; height:${heightStyle};`
        };
    }

    // Measures rendered .block elements in sheet millimetres relative to .paper.
    measureBlockRects() {
        const paper = this.template.querySelector('.paper');
        const zoom = this.zoom;
        if (!paper || !paper.getBoundingClientRect || !zoom) {
            return [];
        }
        const paperRect = paper.getBoundingClientRect();
        const scale = zoom * MM_PX;
        return [...this.template.querySelectorAll('.block')]
            .filter(el => el.getBoundingClientRect)
            .map(el => {
                const r = el.getBoundingClientRect();
                return {
                    key: el.dataset.key,
                    topMm: (r.top - paperRect.top) / scale,
                    bottomMm: (r.bottom - paperRect.top) / scale
                };
            });
    }

    // Measures rendered .pin heights in millimetres so the footer safety clamp respects actual pin height.
    measurePinHeights() {
        const zoom = this.zoom;
        const heights = {};
        if (!zoom) {
            return heights;
        }
        const scale = zoom * MM_PX;
        this.template.querySelectorAll('.pin').forEach(el => {
            if (!el.getBoundingClientRect) {
                return;
            }
            const h = el.getBoundingClientRect().height / scale;
            if (h > 0) {
                heights[el.dataset.key] = h;
            }
        });
        return heights;
    }

    // Returns the block key that an auto or section pin currently lies over on the sheet.
    pinTargetBlockKey(pin) {
        if (!pin || (pin.attach !== 'auto' && pin.attach !== 'section') || !this.model || !this.model.blocks.length) {
            return null;
        }
        const rects = this.measureBlockRects();
        if (rects.length) {
            return findTargetBlock(pin.sheetYMm ?? pin.yMm ?? 0, rects);
        }
        return pin.blockKey || this.model.blocks[0].key;
    }

    renderedCallback() {
        this.watchSize();
        if (!this.model) {
            return;
        }
        const live = this.liveValues;
        const html = new Map();
        this.headerCells.forEach(c => {
            html.set(c.key, live && live.headerMap[c.key] !== undefined ? live.headerMap[c.key] : c.html);
        });
        this.footerCells.forEach(c => {
            html.set(c.key, live && live.footerMap[c.key] !== undefined ? live.footerMap[c.key] : c.html);
        });
        const printableWidth = printablePageWidthPx(this.model.page);
        this.model.blocks.forEach(b => {
            if (b.type === 'Text') {
                if (live && this.editingTextKey !== b.key && live.texts[b.key] !== undefined) {
                    html.set(b.key, `<p>${live.texts[b.key]}</p>`);
                }
            } else {
                const rawHtml = live && b.sectionId && live.sections[b.sectionId] !== undefined ? live.sections[b.sectionId] : b.html;
                html.set(b.key, fitTablesToPageWidth(rawHtml, printableWidth));
            }
        });
        this.model.pinned.forEach(p => {
            if (live && p.text && live.texts[p.key] !== undefined) {
                html.set(p.key, live.texts[p.key]);
            }
        });
        this.template.querySelectorAll('.html').forEach(element => {
            const content = html.get(element.dataset.key);
            if (content !== undefined && this.written.get(element) !== content) {
                // The HTML is the template's own content, written by a template author in the designer; Lightning Web Security sanitises it.
                // lightning-formatted-rich-text would strip the table styles, so the page would not look like the document.
                // eslint-disable-next-line @lwc/lwc/no-inner-html
                element.innerHTML = content;
                this.written.set(element, content);
            }
        });
        if (!this.isEditing && this.pendingPinSync && this.isContentView) {
            const mode = this.pendingPinSync;
            this.pendingPinSync = undefined;
            const blockTops = {};
            this.measureBlockRects().forEach(r => {
                blockTops[r.key] = r.topMm;
            });
            this.model = syncPinsToSheet(this.model, blockTops, { onlySection: mode === 'section' });
            if (mode === 'all' && !this.draggingPinKey && !this.hasUnsavedItems()) {
                this.refreshBaseline();
            }
        }
        if (!this.isEditing && this.pendingRestoreScroll) {
            this.pendingRestoreScroll = false;
            const middle = this.template.querySelector('.middle');
            if (middle) {
                middle.scrollTop = this.savedScrollTop || 0;
            }
        }
        if (!this.isEditing && this.pendingResetScroll) {
            this.pendingResetScroll = false;
            const middle = this.template.querySelector('.middle');
            if (middle) {
                middle.scrollTop = 0;
            }
            const left = this.template.querySelector('.left');
            if (left) {
                left.scrollTop = 0;
            }
        }
        if (this.scrollToKey) {
            const key = this.scrollToKey;
            this.scrollToKey = undefined;
            this.scrollKeyIntoView(key);
        }
        this.updatePinToolbarPosition();
        if (this.showPinPopover && this.pinPopoverAnchorRect) {
            const pop = this.template.querySelector('.pin-popover');
            if (pop && pop.getBoundingClientRect) {
                const pr = pop.getBoundingClientRect();
                if (pr.width > 0 || pr.height > 0) {
                    const next = clampPopoverPos(this.pinPopoverAnchorRect, pr.width, pr.height, window.innerWidth, window.innerHeight);
                    if (Math.abs(next.top - this.pinPopoverPos.top) > 1 || Math.abs(next.left - this.pinPopoverPos.left) > 1) {
                        this.pinPopoverPos = next;
                    }
                }
            }
        }
    }

    // ----- fitting the screen -----
    watchSize() {
        const middle = this.template.querySelector('.middle');
        if (middle !== this.observed) {
            this.observed = middle;
            if (this.observer) {
                this.observer.disconnect();
            }
            if (middle && window.ResizeObserver) {
                this.observer = new window.ResizeObserver(() => this.measure());
                this.observer.observe(middle);
            }
            this.measure();
        } else if (!middle && this.showStart && !this.height) {
            this.measure();
        }
    }
    // The page is zoomed to the width of the middle column, and the screen takes the height left in the window.
    measure() {
        const middle = this.template.querySelector('.middle');
        const shell = this.template.querySelector('.shell');
        if (!shell || (!middle && !this.showStart)) {
            return;
        }
        if (middle && middle.clientWidth && middle.clientWidth !== this.middleWidth) {
            this.middleWidth = middle.clientWidth;
        }
        // from the top the screen has when the Lightning page is not scrolled
        const top = shell.getBoundingClientRect().top + window.scrollY;
        const height = Math.floor(window.innerHeight - Math.max(top, 0) - BELOW_SCREEN_PX);
        if (!this.fullScreen && height !== this.height) {
            this.height = height;
        }
    }
    get shellClass() {
        return this.fullScreen ? 'shell full' : 'shell';
    }
    get shellStyle() {
        return (this.model || this.showStart) && !this.fullScreen && this.height ? `height:${this.height}px;` : '';
    }
    get sheetWidthPx() {
        return (this.model && this.model.page && this.model.page.widthPx) || 794;
    }
    get sheetHeightPx() {
        return (this.model && this.model.page && this.model.page.heightPx) || 1123;
    }
    get sheetWidthMm() {
        return (this.model && this.model.page && this.model.page.widthMm) || PAPER.widthMm;
    }
    get sheetHeightMm() {
        return (this.model && this.model.page && this.model.page.heightMm) || PAPER.heightMm;
    }
    get zoom() {
        return zoomFor(this.zoomMode, this.middleWidth, this.sheetWidthPx);
    }
    get zoomLabel() {
        return `${Math.round(this.zoom * 100)}%`;
    }
    get zoomTitle() {
        return this.zoomMode === 'fit'
            ? `Zoom: automatic fit (${this.zoomLabel})`
            : `Zoom: ${this.zoomLabel}`;
    }
    get isZoomFit() {
        return this.zoomMode === 'fit';
    }
    get zoomMenuExpanded() {
        return this.zoomMenuOpen ? 'true' : 'false';
    }
    get zoomLevelOptions() {
        return ZOOM_LEVELS.map(value => ({
            value,
            label: `${Math.round(value * 100)}%`,
            selected: this.zoomMode === value
        }));
    }
    get pageSetupLabel() {
        const size = (this.model && this.model.page && this.model.page.pageSize) || 'A4';
        const orient = (this.model && this.model.page && this.model.page.pageOrientation) || 'Portrait';
        return `${size} · ${orient}`;
    }
    get paperStyle() {
        return `width:${this.sheetWidthPx}px; min-height:${this.sheetHeightPx}px; zoom:${this.zoom};`;
    }
    get stripStyle() {
        return `width:${this.sheetWidthPx}px; zoom:${this.zoom};`;
    }
    get watermarkLayerStyle() {
        return `height:${this.sheetHeightPx}px;`;
    }
    stepZoomBy(delta) {
        this.zoomMode = stepZoom(this.zoom, delta);
    }
    handleZoomOut = () => {
        this.stepZoomBy(-0.1);
    };
    handleZoomIn = () => {
        this.stepZoomBy(0.1);
    };
    handleZoomFit = () => {
        this.zoomMode = 'fit';
        this.measure();
    };
    handleToggleZoomMenu = event => {
        this.noteInside('zoom');
        if (event && event.stopPropagation) {
            event.stopPropagation();
        }
        this.addMenuOpen = false;
        this.livePopoverOpen = false;
        this.activePinPopover = undefined;
        this.zoomMenuOpen = !this.zoomMenuOpen;
    };
    handleZoomFitMenu = () => {
        this.handleZoomFit();
        this.zoomMenuOpen = false;
    };
    handleZoomInMenu = () => {
        this.handleZoomIn();
        this.zoomMenuOpen = false;
    };
    handleZoomOutMenu = () => {
        this.handleZoomOut();
        this.zoomMenuOpen = false;
    };
    handleZoomLevel = event => {
        const level = Number(event.currentTarget.dataset.zoom);
        if (Number.isFinite(level)) {
            this.zoomMode = level;
        }
        this.zoomMenuOpen = false;
    };
    handleFullScreen = () => {
        this.fullScreen = !this.fullScreen;
    };
    get fullScreenLabel() {
        return this.fullScreen ? 'Exit full screen' : 'Full screen';
    }
    get fullScreenIcon() {
        return this.fullScreen ? 'utility:contract_alt' : 'utility:expand_alt';
    }
    get isEditing() {
        return !!this.editingOptions;
    }
    get showZoomControls() {
        return this.isContentView && !this.isEditing;
    }
    get middleClass() {
        return this.isEditing ? 'middle editing' : 'middle';
    }
    get isContentView() {
        return this.viewMode !== 'list';
    }
    get isListView() {
        return this.viewMode === 'list';
    }
    get contentViewVariant() {
        return this.isContentView ? 'brand' : 'border';
    }
    get listViewVariant() {
        return this.isListView ? 'brand' : 'border';
    }
    handleViewContent = () => this.switchView('content');
    handleViewList = () => this.switchView('list');
    async switchView(next) {
        if (next !== 'content' && next !== 'list') {
            return;
        }
        if (this.isEditing) {
            if (!(await this.confirmLeaveEditor())) {
                return;
            }
            this.closeEditor({ restoreScroll: false });
        }
        this.viewMode = next;
        this.activePinPopover = undefined;
        this.zoomMenuOpen = false;
        try {
            window.localStorage.setItem(VIEW_STORAGE_KEY, next);
        } catch (e) {
            // Ignore storage access errors in restricted browsers.
        }
        if (next === 'content' && this.selectedKey) {
            this.scrollToKey = this.selectedKey;
        }
    }

    // ----- selecting and changing -----
    handleSelect(event) {
        event.stopPropagation();
        const nextKey = event.currentTarget.dataset.key;
        if (nextKey !== this.selectedKey) {
            this.activePinPopover = undefined;
        }
        this.selectedKey = nextKey;
    }
    async handleOutline(event) {
        event.stopPropagation();
        const nextKey = event.currentTarget.dataset.key;
        if (!this.isEditing) {
            this.handleSelect(event);
            this.scrollToKey = this.selectedKey;
            return;
        }
        const block = this.model && this.model.blocks.find(b => b.key === nextKey);
        if (this.editingOptions && this.editingOptions.section && block && block.sectionId === this.editingOptions.section.id) {
            return;
        }
        if (!(await this.confirmLeaveEditor())) {
            return;
        }
        this.selectedKey = nextKey;
        this.activePinPopover = undefined;
        if (block && block.sectionId && block.type !== 'Text') {
            this.editorDirty = false;
            this.editingOptions = { section: this.asSection(block) };
        } else {
            this.closeEditor({ restoreScroll: false });
            this.scrollToKey = nextKey;
        }
    }
    handleMiddleScroll() {
        if (this.selectedPin) {
            this.updatePinToolbarPosition();
        }
    }
    // Places the pin floating toolbar below the pin when it would go above the top of the scroll area.
    updatePinToolbarPosition() {
        if (!this.selectedPin || !this.isContentView) {
            this.pinToolbarBelow = false;
            return;
        }
        const middle = this.template.querySelector('.middle');
        const pinEl = this.template.querySelector(`.pin[data-key="${this.selectedKey}"]`);
        if (!middle || !pinEl || !middle.getBoundingClientRect || !pinEl.getBoundingClientRect) {
            return;
        }
        const middleRect = middle.getBoundingClientRect();
        const pinRect = pinEl.getBoundingClientRect();
        if (middleRect.height === 0 && pinRect.top === 0) {
            return;
        }
        const shouldBeBelow = pinRect.top - TOOLBAR_HEADROOM_PX < middleRect.top;
        if (shouldBeBelow !== this.pinToolbarBelow) {
            this.pinToolbarBelow = shouldBeBelow;
        }
    }
    // Schedules a one-shot scroll and brief outline highlight for the given block or pin key after the next render.
    followKey(key, extraKeys = []) {
        this.scrollToKey = key;
        this.highlightKey = key;
        this.highlightKeys = new Set([key, ...extraKeys].filter(Boolean));
        if (this.highlightTimer) {
            clearTimeout(this.highlightTimer);
        }
        // eslint-disable-next-line @lwc/lwc/no-async-operation
        this.highlightTimer = setTimeout(() => {
            this.highlightTimer = undefined;
            this.highlightKey = undefined;
            this.highlightKeys = new Set();
        }, 1000);
    }
    scrollKeyIntoView(key) {
        const middle = this.template.querySelector('.middle');
        const target = this.isListView
            ? this.template.querySelector(`tr.list-row[data-key="${key}"]`)
            : (this.template.querySelector(`.block[data-key="${key}"]`)
                || this.template.querySelector(`.pin[data-key="${key}"]`));
        scrollIfNotVisible(target, middle);
        if (!this.isListView && target && target.classList && target.classList.contains('block')
            && middle && middle.getBoundingClientRect && target.getBoundingClientRect) {
            const middleRect = middle.getBoundingClientRect();
            const targetRect = target.getBoundingClientRect();
            if ((middleRect.width > 0 || middleRect.height > 0) && (targetRect.width > 0 || targetRect.height > 0)) {
                const headroom = TOOLBAR_HEADROOM_PX * this.zoom;
                const gap = targetRect.top - middleRect.top;
                if (gap < headroom) {
                    middle.scrollTop -= headroom - gap;
                }
            }
        }
        const left = this.template.querySelector('.left');
        const outlineRow = this.template.querySelector(`.item[data-key="${key}"]`);
        scrollIfNotVisible(outlineRow, left);
    }
    get selectedBlock() {
        return this.model && this.model.blocks.find(b => b.key === this.selectedKey);
    }
    get selectedPin() {
        return this.model && this.model.pinned.find(p => p.key === this.selectedKey);
    }
    get selectedBlockIsSection() {
        return !!this.selectedBlock && !!this.selectedBlock.sectionId && !['Text', 'Space'].includes(this.selectedBlock.type);
    }
    get pinToolbarCss() {
        return this.pinToolbarBelow ? 'pin-toolbar below' : 'pin-toolbar';
    }
    get showPinPopover() {
        return !!(this.selectedPin && this.activePinPopover);
    }
    get isPinImagePopover() {
        return this.activePinPopover === 'image';
    }
    get isPinTextPopover() {
        return this.activePinPopover === 'text';
    }
    get isPinAttachPopover() {
        return this.activePinPopover === 'attach';
    }
    get isPinSizePopover() {
        return this.activePinPopover === 'size';
    }
    get pinImagePopoverVariant() {
        return this.isPinImagePopover ? 'brand' : 'border';
    }
    get pinTextPopoverVariant() {
        return this.isPinTextPopover ? 'brand' : 'border';
    }
    get pinAttachPopoverVariant() {
        return this.isPinAttachPopover ? 'brand' : 'border';
    }
    get pinSizePopoverVariant() {
        return this.isPinSizePopover ? 'brand' : 'border';
    }
    get pinPopoverTitle() {
        const titles = { image: 'Image', text: 'Text', attach: 'Pinned to', size: 'Size and position' };
        return titles[this.activePinPopover] || '';
    }
    get pinPopoverStyle() {
        return `top:${this.pinPopoverPos.top}px; left:${this.pinPopoverPos.left}px;`;
    }
    handlePinPopoverImage = event => this.togglePinPopover('image', event);
    handlePinPopoverText = event => this.togglePinPopover('text', event);
    handlePinPopoverAttach = event => this.togglePinPopover('attach', event);
    handlePinPopoverSize = event => this.togglePinPopover('size', event);
    togglePinPopover(name, event) {
        this.noteInside('pin');
        if (event && event.stopPropagation) {
            event.stopPropagation();
        }
        if (this.activePinPopover === name) {
            this.activePinPopover = undefined;
            this.pinPopoverAnchorRect = null;
            return;
        }
        const anchor = event && event.currentTarget;
        const rect = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : null;
        if (rect && (rect.width > 0 || rect.height > 0)) {
            this.pinPopoverAnchorRect = rect;
            this.pinPopoverPos = clampPopoverPos(rect, POPOVER_DEFAULT_WIDTH_PX, POPOVER_DEFAULT_HEIGHT_PX, window.innerWidth, window.innerHeight);
        } else {
            this.pinPopoverAnchorRect = null;
            this.pinPopoverPos = { top: 80, left: 80 };
        }
        this.activePinPopover = name;
    }
    get attachOptions() {
        return Object.keys(ATTACH_LABELS).map(value => ({ value, label: ATTACH_LABELS[value] }));
    }
    get selectedPinAttachValue() {
        if (!this.selectedPin) {
            return 'auto';
        }
        return this.selectedPin.attach === 'section' ? 'auto' : this.selectedPin.attach;
    }
    get selectedPinBand() {
        return this.pinBand(this.selectedPin);
    }
    get selectedPinIsBand() {
        return !!this.selectedPinBand;
    }
    get selectedPinBandLabel() {
        return this.selectedPinBand === 'header' ? 'Header' : this.selectedPinBand === 'footer' ? 'Footer' : '';
    }
    get selectedPinTargetLabel() {
        const pin = this.selectedPin;
        if (!pin) {
            return null;
        }
        const band = this.selectedPinBand;
        if (band === 'header') {
            return 'Printed with the header, on every page the header prints';
        }
        if (band === 'footer') {
            return 'Printed with the footer, on every page the footer prints';
        }
        if (pin.attach !== 'auto' && pin.attach !== 'section') {
            return null;
        }
        const key = this.pinTargetBlockKey(pin);
        const block = key && this.model.blocks.find(b => b.key === key);
        return block ? `Will be linked to: ${block.name}` : 'Will be linked to: (no sections)';
    }
    get selectedPinSheetX() {
        if (!this.selectedPin) {
            return 0;
        }
        const x = this.selectedPin.sheetXMm !== undefined && this.selectedPin.sheetXMm !== null ? this.selectedPin.sheetXMm : this.selectedPin.xMm;
        return Math.round(x);
    }
    get selectedPinSheetY() {
        if (!this.selectedPin) {
            return 0;
        }
        const y = this.selectedPin.sheetYMm !== undefined && this.selectedPin.sheetYMm !== null ? this.selectedPin.sheetYMm : this.selectedPin.yMm;
        return Math.round(y);
    }
    get acceptedImageFormats() {
        return IMAGE_FORMATS;
    }
    get selectedPinImageUrl() {
        return this.selectedPin && this.selectedPin.imageId ? `/sfc/servlet.shepherd/version/download/${this.selectedPin.imageId}` : null;
    }
    get selectedPinHasImage() {
        return !!(this.selectedPin && this.selectedPin.imageId);
    }
    get selectedPinHeightValue() {
        return this.selectedPin && this.selectedPin.heightMm != null ? this.selectedPin.heightMm : '';
    }
    get selectedPinKeepRatio() {
        return !this.selectedPin || this.selectedPin.keepRatio !== false;
    }
    get sizeMin() {
        return SIZE.min;
    }
    get sizeMax() {
        return SIZE.max;
    }
    get sheetBounds() {
        return sheetPinBounds(this.sheetWidthMm, this.sheetHeightMm, this.selectedPin);
    }
    get sheetXMin() {
        return this.sheetBounds.minX;
    }
    get sheetXMax() {
        return this.sheetBounds.maxX;
    }
    get sheetYMin() {
        return this.sheetBounds.minY;
    }
    get sheetYMax() {
        return this.sheetBounds.maxY;
    }
    get selectedPinAutoHeight() {
        if (!this.selectedPin || !this.selectedPinHasImage) {
            return undefined;
        }
        const ratio = this.pinRatios[this.selectedKey];
        if (!Number.isFinite(ratio) || ratio <= 0) {
            return undefined;
        }
        return Math.max(SIZE.min, Math.min(SIZE.max, Math.round(this.selectedPin.widthMm / ratio)));
    }

    handleAddSpace = () => {
        const afterKey = this.selectedBlock ? this.selectedKey : null;
        const at = afterKey ? this.model.blocks.findIndex(b => b.key === afterKey) : -1;
        this.model = addSpaceBlock(this.model, afterKey);
        const added = this.model.blocks[at < 0 ? this.model.blocks.length - 1 : at + 1];
        this.selectedKey = added.key;
        this.followKey(added.key);
        this.activePinPopover = undefined;
    };

    handleSpaceHeight = detail => {
        const block = this.selectedBlock;
        if (this.layoutLocked || !block || block.type !== 'Space') {
            return;
        }
        const { heightMm, name } = spaceBlock(detail.value);
        this.model = updateBlock(this.model, block.key, { heightMm, name });
    };

    get spaceMin() {
        return SPACE.min;
    }
    get spaceMax() {
        return SPACE.max;
    }
    get addSpaceTooltip() {
        return this.layoutLocked ? LOCKED_NOTE : 'Add space between sections';
    }

    handleAddText = () => {
        const afterKey = this.selectedBlock ? this.selectedKey : null;
        const at = afterKey ? this.model.blocks.findIndex(b => b.key === afterKey) : -1;
        this.model = addTextBlock(this.model, afterKey);
        const added = this.model.blocks[at < 0 ? this.model.blocks.length - 1 : at + 1];
        if (added) {
            this.selectedKey = added.key;
            this.followKey(added.key);
        }
        this.activePinPopover = undefined;
    };
    handleAddPin = () => {
        this.model = addPinned(this.model);
        this.selectedKey = this.model.pinned[this.model.pinned.length - 1].key;
        this.followKey(this.selectedKey);
        this.activePinPopover = undefined;
    };
    // a click inside a menu or popover marks itself so the outside-click handler leaves it open
    noteInside(name) {
        if (this._insideClicks) {
            this._insideClicks.add(name);
        }
    }
    pinFocusInside() {
        const active = this.template.activeElement;
        const popover = this.template.querySelector('.pin-popover');
        return !!(active && popover && (active === popover || popover.contains(active)));
    }
    liveFocusInside() {
        const active = this.template.activeElement;
        const popover = this.template.querySelector('.live-popover');
        return !!(active && popover && (active === popover || popover.contains(active)));
    }
    markInside(event) {
        this.noteInside(event.currentTarget.dataset.inside);
    }
    stopToolbarBubble(event) {
        if (event.type === 'click' && event.currentTarget && event.currentTarget.dataset && event.currentTarget.dataset.inside) {
            this.noteInside(event.currentTarget.dataset.inside);
        }
        event.stopPropagation();
    }
    selectFromAction(event) {
        event.stopPropagation();
        this.selectedKey = event.currentTarget.dataset.key;
        this.activePinPopover = undefined;
    }
    handleListMoveUp(event) {
        this.selectFromAction(event);
        return this.handleMoveUp();
    }
    handleListMoveDown(event) {
        this.selectFromAction(event);
        return this.handleMoveDown();
    }
    handleListFilter(event) {
        this.selectFromAction(event);
        return this.handleFilterBlock();
    }
    handleListDuplicate(event) {
        this.selectFromAction(event);
        return this.handleDuplicateSection();
    }
    // an arrow property: c-dxc-icon-button calls when-click as its own property, so a plain method would lose `this`
    handleListCopyTo = event => {
        this.selectFromAction(event);
        return this.handleCopyToTemplate();
    };
    handleListDelete(event) {
        this.selectFromAction(event);
        return this.handleDeleteBlock();
    }
    handleListEdit(event) {
        this.selectFromAction(event);
        if (this.selectedBlockIsSection) {
            return this.handleEditSection();
        }
        if (this.selectedPin) {
            this.viewMode = 'content';
            this.scrollToKey = this.selectedKey;
        }
        return undefined;
    }
    handleListRemovePin(event) {
        this.selectFromAction(event);
        this.handleRemovePin();
    }
    handleListDouble(event) {
        const key = event.currentTarget.dataset.key;
        if (this.model.blocks.some(b => b.key === key)) {
            return this.handleBlockDouble(event);
        }
        this.selectedKey = key;
        this.activePinPopover = undefined;
        return undefined;
    }
    handleMoveUp = () => {
        return this.shift(-1);
    };
    handleMoveDown = () => {
        return this.shift(1);
    };
    async shift(by) {
        if (this.layoutLocked || !this.model || !this.selectedKey) {
            return;
        }
        const index = this.model.blocks.findIndex(b => b.key === this.selectedKey);
        const toIndex = index + by;
        if (index < 0 || toIndex < 0 || toIndex >= this.model.blocks.length) {
            return;
        }
        this.model = moveBlock(this.model, this.selectedKey, toIndex);
        this.pendingPinSync = 'section';
        this.followKey(this.selectedKey);
        await this.persistOrder();
    }
    // Saves the order of all saved sections immediately while leaving unsaved text blocks and pins in the model.
    async persistOrder() {
        const ids = {};
        this.model.blocks.filter(b => b.sectionId).forEach(b => (ids[b.key] = b.sectionId));
        this.model.pinned.filter(p => p.sectionId).forEach(p => (ids[p.key] = p.sectionId));
        const order = orderedSectionIds(this.model, ids);
        if (!order.length) {
            return;
        }
        this.busy = true;
        this.error = undefined;
        try {
            await saveSequences({ allSectionRecords: order.map((id, idx) => ({ Id: id, DxCPQ__Sequence__c: idx })) });
            this.markTemplateSaved(this.templateId);
            this.refreshBaseline();
        } catch (e) {
            this.error = reason(e);
        } finally {
            this.busy = false;
        }
    }
    handleFilterBlock = () => {
        const block = this.selectedBlock;
        if (!block || !block.sectionId) {
            return undefined;
        }
        return DxcSectionFilter.open({
            size: 'large',
            sectionId: block.sectionId,
            sectionName: block.name,
            objectApiName: this.data.template.relatedTo,
            readOnly: this.layoutLocked,
            whenSaved: () => {
                this.markTemplateSaved(this.templateId);
                return this.reload();
            }
        });
    };
    handleDeleteBlock = async () => {
        const block = this.selectedBlock;
        if (this.layoutLocked || !block) {
            return;
        }
        const idx = this.model.blocks.findIndex(b => b.key === block.key);
        const nextBlock = this.model.blocks[idx + 1] || this.model.blocks[idx - 1];
        if (!block.sectionId) {
            this.model = removeBlock(this.model, block.key);
            this.selectedKey = nextBlock ? nextBlock.key : undefined;
            if (this.selectedKey) {
                this.followKey(this.selectedKey);
            }
            return;
        }
        const confirmed = await LightningConfirm.open({
            message: `Delete section ${block.name} from the template? This cannot be undone.`,
            label: 'Delete section',
            theme: 'warning'
        });
        if (!confirmed) {
            return;
        }
        this.busy = true;
        this.error = undefined;
        try {
            const res = await deletetemplate({ secidtobedeleted: block.sectionId, doctemplateid: this.templateId });
            if (!res) {
                throw new Error('Could not delete the section.');
            }
            this.markTemplateSaved(this.templateId);
            this.pendingSelectSectionId = nextBlock && nextBlock.sectionId ? nextBlock.sectionId : undefined;
            this.pendingSelectKey = nextBlock && !nextBlock.sectionId ? nextBlock.key : undefined;
            this.model = removeBlock(this.model, block.key);
            this.selectedKey = nextBlock ? nextBlock.key : undefined;
            if (this.selectedKey) {
                this.followKey(this.selectedKey);
            }
            this.refreshBaseline();
            await this.reload();
        } catch (e) {
            this.error = reason(e);
        } finally {
            this.busy = false;
        }
    };
    handleHideBlock = () => {
        const block = this.selectedBlock;
        if (!block || !block.sectionId) {
            return;
        }
        this.model = updateBlock(this.model, block.key, { hidden: !block.hidden });
    };
    handlePinStepX = detail => this.applyPinNumber('xMm', detail);
    handlePinStepY = detail => this.applyPinNumber('yMm', detail);
    handlePinStepWidth = detail => this.applyPinNumber('widthMm', detail);
    handlePinStepHeight = detail => this.applyPinNumber('heightMm', detail);

    applyPinNumber(field, detail) {
        if (this.layoutLocked || !this.selectedPin) {
            return;
        }
        const value = detail ? detail.value : undefined;
        const source = detail ? detail.source : 'input';
        const raw = value === null || value === undefined ? '' : String(value).trim();
        const ratio = this.selectedPinHasImage ? this.pinRatios[this.selectedKey] : null;

        if (field === 'widthMm') {
            const num = Number(raw);
            if (source === 'blur') {
                const next = !raw ? SIZE.min : Number.isFinite(num) ? num : this.selectedPin.widthMm;
                const changes = sizeAfterChange(this.selectedPin, 'widthMm', next <= 0 ? SIZE.min : next, ratio);
                this.model = updatePinned(this.model, this.selectedKey, changes);
                return;
            }
            if (!raw || !Number.isFinite(num) || num < SIZE.min || num > SIZE.max) {
                return;
            }
            this.model = updatePinned(this.model, this.selectedKey, sizeAfterChange(this.selectedPin, 'widthMm', num, ratio));
            return;
        }

        if (field === 'heightMm') {
            if (source === 'blur' && !raw) {
                this.model = updatePinned(this.model, this.selectedKey, sizeAfterChange(this.selectedPin, 'heightMm', '', ratio));
                return;
            }
            const num = Number(raw);
            if (source === 'blur') {
                if (Number.isFinite(num)) {
                    const clamped = Math.max(SIZE.min, Math.min(Math.round(num), SIZE.max));
                    this.model = updatePinned(this.model, this.selectedKey, sizeAfterChange(this.selectedPin, 'heightMm', clamped, ratio));
                }
                return;
            }
            if (!raw || !Number.isFinite(num) || num < SIZE.min || num > SIZE.max) {
                return;
            }
            this.model = updatePinned(this.model, this.selectedKey, sizeAfterChange(this.selectedPin, 'heightMm', num, ratio));
            return;
        }

        if (field === 'xMm' || field === 'yMm') {
            const num = Number(raw);
            const bounds = this.sheetBounds;
            const min = field === 'xMm' ? bounds.minX : bounds.minY;
            const max = field === 'xMm' ? bounds.maxX : bounds.maxY;
            const curX = this.selectedPin.sheetXMm !== undefined && this.selectedPin.sheetXMm !== null ? this.selectedPin.sheetXMm : this.selectedPin.xMm;
            const curY = this.selectedPin.sheetYMm !== undefined && this.selectedPin.sheetYMm !== null ? this.selectedPin.sheetYMm : this.selectedPin.yMm;
            if (source === 'blur') {
                const next = !raw ? min : Number.isFinite(num) ? num : (field === 'xMm' ? curX : curY);
                this.model = movePinOnSheet(this.model, this.selectedKey, field === 'xMm' ? next : curX, field === 'yMm' ? next : curY);
                return;
            }
            if (!raw || !Number.isFinite(num) || num < min || num > max) {
                return;
            }
            this.model = movePinOnSheet(this.model, this.selectedKey, field === 'xMm' ? num : curX, field === 'yMm' ? num : curY);
        }
    }

    handlePinChange(event) {
        if (this.layoutLocked) {
            return;
        }
        const field = event.target.dataset.field;
        const value = fieldValue(event, field);
        const changes = { [field]: value };
        if (field === 'attach' && value !== 'section') {
            changes.blockKey = null;
        }
        this.model = updatePinned(this.model, this.selectedKey, changes);
    }
    handlePinImageLoad(event) {
        const img = event.target;
        if (!img || !img.naturalWidth || !img.naturalHeight) {
            return;
        }
        const key = img.dataset.key || this.selectedKey;
        if (key) {
            this.pinRatios = { ...this.pinRatios, [key]: img.naturalWidth / img.naturalHeight };
        }
    }
    handleResetPinSize() {
        if (this.selectedKey) {
            this.model = resetPinSize(this.model, this.selectedKey);
        }
    }
    handleRemovePin = () => {
        this.model = removePinned(this.model, this.selectedKey);
        this.selectedKey = undefined;
        this.activePinPopover = undefined;
    };
    handlePinImageUpload(event) {
        const files = event.detail && event.detail.files;
        const imageId = files && files[0] && files[0].contentVersionId;
        if (imageId && this.selectedKey) {
            const nextRatios = { ...this.pinRatios };
            delete nextRatios[this.selectedKey];
            this.pinRatios = nextRatios;
            this.model = setPinImage(this.model, this.selectedKey, imageId);
        }
    }
    handleRemovePinImage() {
        if (this.selectedKey) {
            const nextRatios = { ...this.pinRatios };
            delete nextRatios[this.selectedKey];
            this.pinRatios = nextRatios;
            this.model = setPinImage(this.model, this.selectedKey, null);
        }
    }

    // ----- editing a section in the existing section editors (in-page view); the canvas follows what is saved -----
    async confirmLeaveEditor() {
        if (!this.isEditing || !this.editorDirty) {
            return true;
        }
        return LightningConfirm.open({
            message: 'Leave this section? Unsaved changes will be lost',
            label: 'Unsaved changes',
            theme: 'warning'
        });
    }
    // another template replaces the canvas: unsaved text blocks, pins, spaces and moves would be gone
    async confirmLeaveTemplate() {
        if (!(await this.confirmLeaveEditor())) {
            return false;
        }
        if (!this.hasUnsavedItems()) {
            return true;
        }
        return LightningConfirm.open({
            message: 'Leave this template? The layout changes you have not saved will be lost',
            label: 'Unsaved changes',
            theme: 'warning'
        });
    }
    async openEditor(options) {
        if (this.isEditing && !(await this.confirmLeaveEditor())) {
            return;
        }
        const middle = this.template.querySelector('.middle');
        if (!this.isEditing) {
            if (middle) {
                this.savedScrollTop = middle.scrollTop || 0;
            }
            this.savedFullScreen = this.fullScreen;
            this.fullScreen = true;
        }
        const editType = (options.section && options.section.type) || options.newType;
        if (editType === 'Header' || editType === 'Footer') {
            this.selectedKey = undefined;
            this.highlightKey = undefined;
        }
        this.activePinPopover = undefined;
        this.editorDirty = false;
        this.editingOptions = {
            section: options.section,
            newType: options.newType,
            position: options.position
        };
    }
    closeEditor({ restoreScroll = true } = {}) {
        this.editingOptions = undefined;
        this.editorDirty = false;
        this.fullScreen = !!this.savedFullScreen;
        this.savedFullScreen = false;
        if (restoreScroll) {
            this.pendingRestoreScroll = true;
        }
    }
    handleEditorBack() {
        this.closeEditor({ restoreScroll: true });
    }
    async handleEditorSaved() {
        this.markTemplateSaved(this.templateId);
        const selectAdded = !(this.editingOptions && this.editingOptions.section);
        await this.reload({ selectAdded });
        this.closeEditor({ restoreScroll: !selectAdded });
    }
    async handleEditorDeleted() {
        this.markTemplateSaved(this.templateId);
        await this.reload();
        this.closeEditor({ restoreScroll: true });
    }
    handleEditorDirtyChange(event) {
        this.editorDirty = !!event.detail;
    }
    asSection(b) {
        return { id: b.sectionId, type: b.type, name: b.name, sequence: b.sequence };
    }
    handleEditSection = () => {
        return this.openEditor({ section: this.asSection(this.selectedBlock) });
    };
    handleBlockDouble(event) {
        const block = this.model.blocks.find(b => b.key === event.currentTarget.dataset.key);
        if (block && block.type === 'Space') {
            this.selectedKey = block.key;
            return undefined;
        }
        if (block && block.type === 'Text') {
            this.selectedKey = block.key;
            if (!this.layoutLocked) {
                this.editingTextKey = block.key;
                this.textEditedWhileLive = false;
            }
            return undefined;
        }
        if (block && block.sectionId) {
            this.selectedKey = block.key;
            return this.openEditor({ section: this.asSection(block) });
        }
        return undefined;
    }
    handleTextBlockChange(event) {
        if (this.layoutLocked) {
            return;
        }
        const key = event.currentTarget.dataset.key;
        const text = event.detail && event.detail.value !== undefined ? event.detail.value : event.target.value;
        this.model = updateBlock(this.model, key, { text });
        if (this.isLiveActive) {
            this.textEditedWhileLive = true;
        }
    }
    handleTextBlockBlur() {
        this.editingTextKey = undefined;
        if (this.textEditedWhileLive && this.isLiveActive) {
            this.textEditedWhileLive = false;
            this.fetchLivePreview(this.liveValues.recordId);
        }
    }
    handleEditHeader() {
        return this.model.page.headerSection ? this.openEditor({ section: this.model.page.headerSection }) : undefined;
    }
    handleEditFooter() {
        return this.model.page.footerSection ? this.openEditor({ section: this.model.page.footerSection }) : undefined;
    }
    // the strips beside the page: edit the header or footer, or add it when the template has none
    get headerStripLabel() {
        if (!this.model.page.headerSection) {
            return 'Add header';
        }
        return this.layoutLocked ? 'View header' : 'Edit header';
    }
    // a locked template has nothing to add, so only an existing header or footer gets its strip
    get showHeaderStrip() {
        return !this.layoutLocked || !!this.model.page.headerSection;
    }
    get showFooterStrip() {
        return !this.layoutLocked || !!this.model.page.footerSection;
    }
    get addTextTooltip() {
        return this.layoutLocked ? LOCKED_NOTE : 'Add a text block to the page';
    }
    get addPinTooltip() {
        return this.layoutLocked ? LOCKED_NOTE : 'Add a pinned text or image that you can place anywhere';
    }
    get addSectionTooltip() {
        return this.layoutLocked ? LOCKED_NOTE : 'Add a section to the template (text, table, related list, clause...)';
    }
    get addFromDisabled() {
        return this.layoutLocked || this.busy;
    }
    get addFromTooltip() {
        return this.layoutLocked ? LOCKED_NOTE : 'Add sections from another template';
    }
    get currentTemplateForCopy() {
        if (!this.data || !this.data.template) {
            return {};
        }
        return {
            ...this.data.template,
            hasHeader: Boolean(this.model && this.model.page && this.model.page.headerSection),
            hasFooter: Boolean(this.model && this.model.page && this.model.page.footerSection)
        };
    }
    get bodySectionsForCopy() {
        if (!this.model || !Array.isArray(this.model.blocks)) {
            return [];
        }
        return this.model.blocks
            .filter(b => b.sectionId && b.type !== 'Header' && b.type !== 'Footer')
            .map(b => ({ sectionId: b.sectionId, name: b.name, type: b.type }));
    }
    get hasUnsavedCanvasChanges() {
        return this.hasUnsavedItems() || this.layoutChanged;
    }
    async ensureSavedForSectionTransfer() {
        if (!this.hasUnsavedCanvasChanges) {
            return true;
        }
        const ok = await LightningConfirm.open({
            message: 'Save your changes first? Sections are copied from the saved template.',
            label: 'Save layout first?',
            theme: 'warning'
        });
        if (!ok) {
            return false;
        }
        await this.handleSaveLayout();
        return !this.error && !this.hasUnsavedCanvasChanges;
    }
    handleDuplicateSection = async () => {
        if (this.busy || this.layoutLocked || !this.model) {
            return undefined;
        }
        const targetKey = this.selectedKey;
        const initialBlock = this.selectedBlock || this.model.blocks.find(b => b.key === targetKey);
        if (!initialBlock || initialBlock.type === 'Header' || initialBlock.type === 'Footer') {
            return undefined;
        }
        if (!(await this.ensureSavedForSectionTransfer())) {
            return undefined;
        }
        const block = this.selectedBlock || (this.model && this.model.blocks.find(b => b.key === targetKey));
        if (!block || !block.sectionId || block.type === 'Header' || block.type === 'Footer') {
            return undefined;
        }
        this.busy = true;
        this.error = undefined;
        this.copyBanner = undefined;
        try {
            const res = await duplicateSection({ sectionId: block.sectionId });
            this.markTemplateSaved(this.templateId);
            const messages = Array.isArray(res && res.messages) ? res.messages : [];
            const banner = {
                mode: 'duplicate',
                message: `Duplicated as "${res.newName}".`,
                warnings: messages.map((text, idx) => ({ key: `dup-w-${idx}`, text })),
                hasWarnings: messages.length > 0,
                targetTemplateId: res.templateId || this.templateId,
                undoToken: null,
                showOpenTemplate: false,
                showUndo: false
            };
            const highlightIds = Array.isArray(res.createdSectionIds) && res.createdSectionIds.length
                ? res.createdSectionIds
                : [res.newSectionId];
            this.copyBanner = banner;
            await this.loadTemplate(this.templateId, {
                selectSectionId: res.newSectionId,
                highlightSectionIds: highlightIds
            });
            this.copyBanner = banner;
        } catch (e) {
            this.error = reason(e);
        } finally {
            this.busy = false;
        }
        return undefined;
    };
    handleCopyToTemplate = async () => {
        if (this.busy || !this.model) {
            return undefined;
        }
        const targetKey = this.selectedKey;
        const initialBlock = this.selectedBlock || this.model.blocks.find(b => b.key === targetKey);
        if (!initialBlock || initialBlock.type === 'Header' || initialBlock.type === 'Footer') {
            return undefined;
        }
        if (!(await this.ensureSavedForSectionTransfer())) {
            return undefined;
        }
        const block = this.selectedBlock || (this.model && this.model.blocks.find(b => b.key === targetKey));
        if (!block || !block.sectionId || block.type === 'Header' || block.type === 'Footer') {
            return undefined;
        }
        this.error = undefined;
        const outcome = await DxcCopySectionModal.open({
            size: 'large',
            mode: 'copyTo',
            hideTranslations: !this.showTranslationTools,
            currentTemplate: this.currentTemplateForCopy,
            sourceSectionId: block.sectionId,
            targetSections: []
        });
        if (outcome && outcome.copyResult) {
            await this.applyCopyModalOutcome(outcome);
        }
        return outcome;
    };
    handleAddFromTemplate = async () => {
        if (this.busy || this.layoutLocked || !this.model) {
            return undefined;
        }
        if (!(await this.ensureSavedForSectionTransfer())) {
            return undefined;
        }
        this.error = undefined;
        const outcome = await DxcCopySectionModal.open({
            size: 'large',
            mode: 'addFrom',
            hideTranslations: !this.showTranslationTools,
            currentTemplate: this.currentTemplateForCopy,
            sourceSectionId: null,
            targetSections: this.bodySectionsForCopy
        });
        if (outcome && outcome.copyResult) {
            await this.applyCopyModalOutcome(outcome);
        }
        return outcome;
    };
    async applyCopyModalOutcome(outcome) {
        const { mode, copyResult, sourceTemplateName, targetTemplateName } = outcome;
        const copiedCount = (Array.isArray(copyResult.sections) && copyResult.sections.filter(s => s.willCopy).length)
            || (Array.isArray(copyResult.createdSectionIds) ? copyResult.createdSectionIds.length : 0);
        const warningTexts = [
            ...(Array.isArray(copyResult.warnings) ? copyResult.warnings : []),
            ...(Array.isArray(copyResult.translationConflicts) ? copyResult.translationConflicts : [])
        ];
        const warnings = warningTexts.map((text, idx) => ({ key: `cw-${idx}`, text }));
        const message = mode === 'copyTo'
            ? `${copiedCount} section${copiedCount === 1 ? '' : 's'} copied to "${targetTemplateName}".`
            : `Added ${copiedCount} section${copiedCount === 1 ? '' : 's'} from "${sourceTemplateName}".`;
        const banner = {
            mode,
            message,
            warnings,
            hasWarnings: warnings.length > 0,
            targetTemplateId: copyResult.targetTemplateId || '',
            undoToken: copyResult.undoToken || null,
            showOpenTemplate: mode === 'copyTo' && Boolean(copyResult.targetTemplateId),
            showUndo: Boolean(copyResult.undoToken)
        };
        this.copyBanner = banner;
        if (mode === 'addFrom') {
            this.markTemplateSaved(this.templateId);
            const highlightIds = [
                ...(Array.isArray(copyResult.createdSectionIds) ? copyResult.createdSectionIds : []),
                copyResult.replacedHeaderId,
                copyResult.replacedFooterId
            ].filter(Boolean);
            const firstId = (copyResult.createdSectionIds && copyResult.createdSectionIds[0]) || highlightIds[0];
            await this.loadTemplate(this.templateId, {
                selectSectionId: firstId,
                highlightSectionIds: highlightIds
            });
            this.copyBanner = banner;
        } else if (mode === 'copyTo' && copyResult.targetTemplateId) {
            this.markTemplateSaved(copyResult.targetTemplateId);
        }
    }
    handleOpenCopiedTemplate = async () => {
        if (this.busy || !this.copyBanner || !this.copyBanner.targetTemplateId) {
            return undefined;
        }
        if (!(await this.confirmLeaveTemplate())) {
            return undefined;
        }
        const nextId = this.copyBanner.targetTemplateId;
        this.copyBanner = undefined;
        return this.loadTemplate(nextId);
    };
    handleUndoCopy = async () => {
        if (this.busy || !this.copyBanner || !this.copyBanner.undoToken) {
            return;
        }
        const token = this.copyBanner.undoToken;
        const prevBanner = this.copyBanner;
        this.busy = true;
        this.error = undefined;
        try {
            const res = await undoCopy({ token });
            const nextBanner = {
                mode: prevBanner.mode,
                message: (res && res.message) || 'Copy undone.',
                warnings: [],
                hasWarnings: false,
                targetTemplateId: prevBanner.targetTemplateId,
                undoToken: null,
                showOpenTemplate: prevBanner.showOpenTemplate,
                showUndo: false
            };
            this.copyBanner = nextBanner;
            if (res && res.targetTemplateId === this.templateId) {
                await this.loadTemplate(this.templateId);
                this.copyBanner = nextBanner;
            }
        } catch (e) {
            this.error = reason(e);
        } finally {
            this.busy = false;
        }
    };
    handleDismissCopyBanner = () => {
        this.copyBanner = undefined;
    };
    get headerModeNote() {
        return this.model.page.headerSection ? HEADER_MODE_NOTES[this.model.page.headerMode || 'all'] : null;
    }
    get watermarkInfo() {
        return this.data ? watermarkView(this.data.template) : null;
    }
    get watermarkNote() {
        return this.watermarkInfo ? this.watermarkInfo.note : null;
    }
    get showWatermarkOnPage1() {
        return !!(this.watermarkInfo && this.watermarkInfo.showOnPage1);
    }
    get watermarkUrl() {
        if (!this.showWatermarkOnPage1) {
            return null;
        }
        return this.watermarkFallback ? this.watermarkInfo.fallbackUrl : this.watermarkInfo.url;
    }
    handleWatermarkError() {
        if (!this.watermarkFallback) {
            this.watermarkFallback = true;
        }
    }
    get footerStripLabel() {
        if (!this.model.page.footerSection) {
            return 'Add footer';
        }
        return this.layoutLocked ? 'View footer' : 'Edit footer';
    }
    handleHeaderStrip() {
        return this.model.page.headerSection ? this.handleEditHeader() : this.openEditor({ newType: 'Header', position: -1 });
    }
    handleFooterStrip() {
        return this.model.page.footerSection ? this.handleEditFooter() : this.openEditor({ newType: 'Footer', position: Math.max(-1, ...this.data.sections.map(s => s.sequence)) + 1 });
    }
    get addSectionOptions() {
        const options = [
            { value: 'Context', label: 'Text section' },
            { value: 'Clause', label: 'Clause' },
            { value: 'Table', label: 'Table' },
            { value: 'Related Objects', label: 'Related list' }
        ];
        if (!this.model.page.headerSection) {
            options.push({ value: 'Header', label: 'Header' });
        }
        if (!this.model.page.footerSection) {
            options.push({ value: 'Footer', label: 'Footer' });
        }
        return options;
    }
    handleToggleAddMenu = event => {
        this.noteInside('menu');
        if (event && event.stopPropagation) {
            event.stopPropagation();
        }
        this.addMenuOpen = !this.addMenuOpen;
    };
    handleAddSectionItem(event) {
        const value = event.currentTarget.dataset.value;
        this.addMenuOpen = false;
        return this.handleAddSection({ detail: { value } });
    }
    // "Add Existing Section" in the add menu: the same window as before (sections copied from another template)
    handleAddExistingSection() {
        this.addMenuOpen = false;
        return this.handleAddFromTemplate();
    }
    handleAddSection(event) {
        this.addMenuOpen = false;
        const position = Math.max(-1, ...this.data.sections.map(s => s.sequence)) + 1;
        return this.openEditor({ newType: event.detail.value, position });
    }
    // ----- saving the layout: text blocks and pinned items are saved as sections (DxcCanvasLayoutController), the order of everything with the designer's Apex -----
    get layoutChanged() {
        return !!this.model && layoutSignature(this.model) !== this.baseline;
    }
    // Returns true when the canvas still has unsaved layout items or edits compared to the server data.
    hasUnsavedItems() {
        if (!this.model) {
            return false;
        }
        if (this.model.blocks.some(b => !b.sectionId) || this.model.pinned.some(p => p.attach !== 'header' && p.attach !== 'footer' && !p.sectionId)) {
            return true;
        }
        const sections = (this.data && this.data.sections) || [];
        const saved = sections.filter(s => s.layoutDetails).map(s => s.id);
        if (savePlan(this.model, saved).remove.length > 0) {
            return true;
        }
        const server = buildModel(sections, this.data && this.data.pageSetup);
        const serverBlocks = new Map(server.blocks.filter(b => b.sectionId).map(b => [b.sectionId, b]));
        const serverBlockIds = new Map(server.blocks.map(b => [b.key, b.sectionId]));
        const modelBlockIds = new Map(this.model.blocks.map(b => [b.key, b.sectionId]));
        const textChanged = this.model.blocks.some(b => {
            if (!b.sectionId || b.type !== 'Text') {
                return false;
            }
            const orig = serverBlocks.get(b.sectionId);
            return !orig || orig.text !== b.text || orig.newPage !== b.newPage;
        });
        if (textChanged) {
            return true;
        }
        const serverPins = new Map(server.pinned.filter(p => p.sectionId).map(p => [p.sectionId, p]));
        const serverBandPins = JSON.stringify(server.pinned.filter(p => p.attach === 'header' || p.attach === 'footer').map(p => [p.attach, p.key, p.text, p.imageId || null, p.xMm, p.yMm, p.widthMm, p.heightMm ?? null, p.keepRatio !== false]));
        const modelBandPins = JSON.stringify(this.model.pinned.filter(p => p.attach === 'header' || p.attach === 'footer').map(p => [p.attach, p.key, p.text, p.imageId || null, p.xMm, p.yMm, p.widthMm, p.heightMm ?? null, p.keepRatio !== false]));
        if (serverBandPins !== modelBandPins) {
            return true;
        }
        return this.model.pinned.filter(p => p.attach !== 'header' && p.attach !== 'footer').some(p => {
            const orig = serverPins.get(p.sectionId);
            if (!orig) {
                return true;
            }
            const attachId = p.attach === 'section' ? modelBlockIds.get(p.blockKey) || null : null;
            const origAttachId = orig.attach === 'section' ? serverBlockIds.get(orig.blockKey) || null : null;
            const sheetMoved = p.sheetXMm !== undefined && p.sheetXMm !== null && p.savedSheetXMm !== undefined && p.savedSheetXMm !== null
                && (Math.round(p.sheetXMm * 10) !== Math.round(p.savedSheetXMm * 10) || Math.round(p.sheetYMm * 10) !== Math.round(p.savedSheetYMm * 10));
            return sheetMoved
                || p.text !== orig.text
                || (p.imageId || null) !== (orig.imageId || null)
                || p.xMm !== orig.xMm
                || p.yMm !== orig.yMm
                || p.widthMm !== orig.widthMm
                || (p.heightMm ?? null) !== (orig.heightMm ?? null)
                || (p.keepRatio !== false) !== (orig.keepRatio !== false)
                || p.attach !== orig.attach
                || attachId !== origAttachId;
        });
    }
    refreshBaseline() {
        if (this.model && !this.hasUnsavedItems()) {
            this.baseline = layoutSignature(this.model);
        }
    }
    get layoutLocked() {
        return !!(this.data && this.data.template && (this.data.template.active || this.data.template.previouslyActive));
    }
    get lockedBannerText() {
        if (!this.data || !this.data.template) {
            return '';
        }
        return this.data.template.active
            ? 'This template is active and read-only. Make a new version with Save as to edit it.'
            : 'This template was active before, so it is read-only. Make a new version with Save as to edit it.';
    }
    get layoutTitle() {
        return this.layoutLocked ? LOCKED_NOTE : 'Save the text blocks, the pinned items and the order of the sections in the template';
    }
    async handleSaveLayout() {
        this.busy = true;
        this.error = undefined;
        try {
            const templateId = this.templateId;
            const { model: resolved, clamped, missingHeader, missingFooter } = resolvePinsForSave(this.model, this.measureBlockRects(), this.measurePinHeights());
            this.model = resolved;
            if (missingHeader) {
                this.toast('Header required', 'Add a header first to pin items in it', 'warning');
            }
            if (missingFooter) {
                this.toast('Footer required', 'Add a footer first to pin items in it', 'warning');
            }
            if (!missingHeader && !missingFooter && clamped) {
                this.toast('Pin moved inside printable area', 'One or more pins were moved inside the printable area before saving.', 'info');
            }
            const saved = this.data.sections.filter(s => s.layoutDetails).map(s => s.id);
            const plan = savePlan(this.model, saved);
            for (const sectionId of plan.remove) {
                await deleteItem({ sectionId }); // eslint-disable-line no-await-in-loop
            }
            const ids = {};
            this.model.blocks.filter(b => b.sectionId).forEach(b => (ids[b.key] = b.sectionId));
            this.model.pinned.filter(p => p.sectionId).forEach(p => (ids[p.key] = p.sectionId));
            for (const item of plan.saves) {
                const beforeSectionId = item.targetKey ? ids[item.targetKey] : null;
                ids[item.key] = await saveItem({ templateId, itemJson: JSON.stringify(item.json), beforeSectionId }); // eslint-disable-line no-await-in-loop
            }
            if (this.model.page.headerSection) {
                await saveBandPins({ templateId, band: 'header', pinsJson: JSON.stringify(plan.headerPins) });
            }
            if (this.model.page.footerSection) {
                await saveBandPins({ templateId, band: 'footer', pinsJson: JSON.stringify(plan.footerPins) });
            }
            const selectedSectionId = ids[this.selectedKey]
                || (this.selectedBlock && this.selectedBlock.sectionId)
                || (this.selectedPin && this.selectedPin.sectionId);
            const order = orderedSectionIds(this.model, ids);
            await saveSequences({ allSectionRecords: order.map((id, index) => ({ Id: id, DxCPQ__Sequence__c: index })) });
            this.markTemplateSaved(templateId);
            await this.loadTemplate(templateId, { selectSectionId: selectedSectionId });
        } catch (e) {
            this.error = reason(e);
        } finally {
            this.busy = false;
        }
    }
    // The saved template again, with the arrangement made on the canvas kept.
    async reload({ selectAdded = false } = {}) {
        try {
            const previousIds = selectAdded && this.model
                ? new Set(this.model.blocks.map(b => b.sectionId).filter(Boolean))
                : null;
            const data = await getCanvas({ templateId: this.templateId });
            this.watermarkFallback = false;
            this.data = data;
            this.model = refreshSections(this.model, data.sections, data.pageSetup);
            this.pendingPinSync = this.hasUnsavedItems() ? 'section' : 'all';
            this.listTemplate(data.template);
            if (previousIds) {
                const added = this.model.blocks.find(b => b.sectionId && !previousIds.has(b.sectionId));
                if (added) {
                    this.selectedKey = added.key;
                    this.followKey(added.key);
                }
            } else if (this.pendingSelectSectionId !== undefined || this.pendingSelectKey !== undefined) {
                this.applyPendingSelection();
            }
            // Refresh baseline after any successful server reload when there are no unsaved layout items.
            this.refreshBaseline();
            if (this.isLiveActive) {
                await this.fetchLivePreview(this.liveValues.recordId);
            }
        } catch (e) {
            this.error = reason(e);
        } finally {
            this.pendingSelectSectionId = undefined;
            this.pendingSelectKey = undefined;
        }
    }
    applyPendingSelection() {
        let match;
        if (this.pendingSelectSectionId) {
            match = this.model.blocks.find(b => b.sectionId === this.pendingSelectSectionId);
        } else if (this.pendingSelectKey) {
            match = this.model.blocks.find(b => b.key === this.pendingSelectKey) || this.model.blocks[0];
        }
        this.pendingSelectSectionId = undefined;
        this.pendingSelectKey = undefined;
        this.selectedKey = match ? match.key : undefined;
        if (match) {
            this.followKey(match.key);
        }
    }

    // ----- drag to reorder flowing blocks -----
    handleDragStart(event) {
        this.draggedKey = event.currentTarget.dataset.key;
        event.dataTransfer.setData('text/plain', this.draggedKey);
    }
    handleDragOver(event) {
        event.preventDefault();
    }
    handleDrop(event) {
        event.preventDefault();
        if (this.draggedKey) {
            this.model = moveBlock(this.model, this.draggedKey, Number(event.currentTarget.dataset.index));
            this.pendingPinSync = 'section';
            this.draggedKey = undefined;
        }
    }

    // ----- drag a pinned item freely -----
    handlePinDown(event) {
        event.preventDefault();
        event.stopPropagation();
        const key = event.currentTarget.dataset.key;
        this.activePinPopover = undefined;
        this.selectedKey = key;
        if (this.layoutLocked) {
            return;
        }
        const pin = this.model.pinned.find(p => p.key === key);
        const startX = pin.sheetXMm !== undefined && pin.sheetXMm !== null ? pin.sheetXMm : pin.xMm;
        const startY = pin.sheetYMm !== undefined && pin.sheetYMm !== null ? pin.sheetYMm : pin.yMm;
        const start = { x: event.clientX, y: event.clientY, xMm: startX, yMm: startY };
        const zoom = this.zoom;
        this.stopDragging();
        this.draggingPinKey = key;
        this.onMove = move => {
            const next = draggedTo(start, move.clientX - start.x, move.clientY - start.y, zoom);
            this.model = movePinOnSheet(this.model, key, next.xMm, next.yMm);
        };
        this.onUp = () => this.stopDragging();
        window.addEventListener('mousemove', this.onMove);
        window.addEventListener('mouseup', this.onUp);
    }
    stopDragging() {
        this.draggingPinKey = undefined;
        if (this.onMove) {
            window.removeEventListener('mousemove', this.onMove);
            window.removeEventListener('mouseup', this.onUp);
            this.onMove = undefined;
        }
    }

    // ----- template details dialog and actions -----
    get versions() {
        return this.data.versions.map(v => ({ ...v, label: `Version ${v.versionNumber}${v.active ? ' (active)' : ''}${v.id === this.templateId ? ' · shown' : ''}` }));
    }
    handleTemplateDetails = () => {
        if (!this.data) {
            return undefined;
        }
        this.activePinPopover = undefined;
        return DxcTemplateDetails.open({
            size: 'large',
            templateInfo: this.data.template,
            versions: this.versions,
            whenChanged: () => {
                this.markTemplateSaved(this.templateId);
                return this.reload();
            },
            whenSelectVersion: async id => ((await this.confirmLeaveTemplate()) ? this.loadTemplate(id) : undefined)
        });
    };

    // ----- the template: activate, clone (Save As), delete; they work with the designer's own Apex and components -----
    // A popup cannot show a toast itself, so it is given this function.
    toast = (title, message, variant) => this.dispatchEvent(new ShowToastEvent({ title, message, variant }));
    handlePageSettingsClick = () => (this.data ? this.handlePageSettings() : undefined);
    handlePageSettings() {
        return DxcPageSettings.open({
            size: 'large',
            templateInfo: this.data.template,
            hasFirstHeader: this.model.page.hasFirstHeader,
            whenSaved: () => {
                this.markTemplateSaved(this.templateId);
                return this.reload();
            },
            notify: this.toast
        });
    }
    handleWatermark = () => {
        return DxcWatermark.open({
            size: 'large',
            templateInfo: this.data.template,
            whenSaved: () => {
                this.markTemplateSaved(this.templateId);
                return this.reload();
            },
            notify: this.toast
        });
    };
    // New template: an empty draft for the chosen object, then the canvas opens it (leaving an unsaved editor is confirmed first).
    handleNewTemplate = async () => {
        if (!(await this.confirmLeaveTemplate())) {
            return undefined;
        }
        return DxcTemplateNew.open({
            size: 'small',
            whenCreated: id => {
                this.markTemplateSaved(id);
                return this.loadTemplate(id);
            }
        });
    };
    handleTemplateHome = () => DxcTemplateHome.open({
        size: 'large',
        whenOpen: async id => {
            if (!(await this.confirmLeaveTemplate())) {
                return undefined;
            }
            return this.loadTemplate(id);
        },
        whenListed: list => {
            this.templates = [...list];
        },
        whenDeleted: id => {
            if (this.templateId === id) {
                this.templateId = undefined;
                this.data = undefined;
                this.model = undefined;
                this.selectedKey = undefined;
            }
            this.templates = this.templates.filter(template => template.id !== id);
        }
    });
    // The copy is made from what is saved, and opening it drops the rest: ask first.
    async handleClone() {
        if (!(await this.confirmLeaveTemplate())) {
            return undefined;
        }
        return DxcTemplateClone.open({ size: 'medium', templateInfo: this.data.template, whenCreated: made => this.loadTemplate(made.id) });
    }
    async handleActivate() {
        this.busy = true;
        this.error = undefined;
        try {
            const { active, name, parentTemplateId: parentId } = this.data.template;
            // activating first asks about the pictures the template prints
            const review = active ? { review: false } : await askPictureSharing(this.templateId, name);
            if (review.cancelled) {
                return;
            }
            if (review.review) {
                const warning = sharingWarning(review, await activateReviewed(this.templateId, parentId, review.choices));
                if (warning) {
                    this.toast('Template activated', warning, 'warning');
                }
            } else {
                await activateTemplate({ templateId: this.templateId, parentId, isActive: !active });
            }
            await this.reload();
        } catch (e) {
            this.error = reason(e);
        } finally {
            this.busy = false;
        }
    }
    get activateIcon() {
        return this.data && this.data.template && this.data.template.active ? 'utility:ban' : 'utility:check';
    }
    get activateLabel() {
        return this.data && this.data.template && this.data.template.active ? 'Deactivate' : 'Activate';
    }
    get activateTooltip() {
        return this.data && this.data.template && this.data.template.active ? 'Deactivate this template' : 'Activate this template';
    }
    get deleteDisabled() {
        return !!(this.data && this.data.template && this.data.template.active);
    }
    get deleteTooltip() {
        return this.deleteDisabled ? 'An active template cannot be deleted: deactivate it first' : 'Delete this template';
    }
    handleSaveAsClick = () => (this.data ? this.handleClone() : undefined);
    handleActivateClick = () => (this.data ? this.handleActivate() : undefined);
    handleDeleteClick = async () => {
        if (!this.data || this.deleteDisabled) {
            return undefined;
        }
        const confirmed = await LightningConfirm.open({
            message: 'Delete this template and its sections for good?',
            label: 'Delete template',
            theme: 'error'
        });
        return confirmed ? this.handleConfirmDelete() : undefined;
    };
    async handleConfirmDelete() {
        this.busy = true;
        this.error = undefined;
        try {
            await deleteTemplate({ templateId: this.templateId });
            this.templates = this.templates.filter(t => t.id !== this.templateId);
            this.templateId = undefined;
            this.data = undefined;
            this.model = undefined;
            this.selectedKey = undefined;
        } catch (e) {
            this.error = reason(e);
        } finally {
            this.busy = false;
        }
    }

    // ----- live data preview (display-only; never changes the saved model) -----
    get isLiveActive() {
        return !!(this.liveValues && this.liveValues.recordId);
    }
    get liveRecordLabel() {
        return (this.liveValues && this.liveValues.recordLabel) || '';
    }
    get liveWarnings() {
        return this.liveValues && Array.isArray(this.liveValues.warnings) ? this.liveValues.warnings : [];
    }
    get hasLiveWarnings() {
        return this.isLiveActive && this.liveWarnings.length > 0;
    }
    get liveDataVariant() {
        return this.isLiveActive ? 'brand' : 'border';
    }
    get templateObjectApiName() {
        return this.data && this.data.template ? this.data.template.relatedTo : undefined;
    }
    get liveShowDisabled() {
        return !this.livePendingRecordId || this.liveBusy;
    }
    readSavedLiveRecord(templateId) {
        if (!templateId) {
            return undefined;
        }
        try {
            return window.sessionStorage.getItem(`${LIVE_RECORD_STORAGE_PREFIX}${templateId}`) || undefined;
        } catch (e) {
            return undefined;
        }
    }
    saveLiveRecord(templateId, recordId) {
        if (!templateId || !recordId) {
            return;
        }
        try {
            window.sessionStorage.setItem(`${LIVE_RECORD_STORAGE_PREFIX}${templateId}`, recordId);
        } catch (e) {
            // Ignore storage access errors in restricted browsers.
        }
    }
    clearLivePreview() {
        this.liveRequestSeq++;
        this.liveValues = undefined;
        this.livePopoverOpen = false;
        this.liveBusy = false;
    }
    handleToggleLivePopover = event => {
        this.noteInside('live');
        if (event && event.stopPropagation) {
            event.stopPropagation();
        }
        this.addMenuOpen = false;
        this.zoomMenuOpen = false;
        this.activePinPopover = undefined;
        if (!this.livePopoverOpen && !this.livePendingRecordId) {
            this.livePendingRecordId = (this.liveValues && this.liveValues.recordId) || this.readSavedLiveRecord(this.templateId);
        }
        this.livePopoverOpen = !this.livePopoverOpen;
    };
    handleLiveRecordChange(event) {
        const recordId = event.detail && event.detail.recordId ? event.detail.recordId : undefined;
        this.livePendingRecordId = recordId;
        if (recordId) {
            this.fetchLivePreview(recordId);
        }
    }
    handleLiveShow() {
        if (this.livePendingRecordId) {
            this.fetchLivePreview(this.livePendingRecordId);
        }
    }
    handleStopLive = () => {
        this.clearLivePreview();
    };
    async fetchLivePreview(recordId) {
        if (!this.model || !this.templateId || !recordId) {
            return;
        }
        const textEntries = [];
        this.model.blocks.filter(b => b.type === 'Text').forEach(b => textEntries.push({ key: b.key, text: b.text || '' }));
        this.model.pinned.filter(p => p.text).forEach(p => textEntries.push({ key: p.key, text: p.text }));

        const seq = ++this.liveRequestSeq;
        this.liveBusy = true;
        if (this.liveValues && this.liveValues.warnings && this.liveValues.warnings.length) {
            this.liveValues = { ...this.liveValues, warnings: [] };
        }
        try {
            const res = await getLivePreviewForLanguage({
                templateId: this.templateId,
                recordId,
                texts: textEntries.map(e => e.text),
                previewLanguage: this.previewLanguage
            });
            if (seq !== this.liveRequestSeq) {
                return;
            }
            const texts = {};
            const mergedTexts = Array.isArray(res.texts) ? res.texts : [];
            textEntries.forEach((entry, idx) => {
                if (mergedTexts[idx] !== undefined) {
                    texts[entry.key] = mergedTexts[idx];
                }
            });
            const warnings = Array.isArray(res.warnings)
                ? res.warnings.filter(w => w !== null && w !== undefined && String(w).trim() !== '').map(w => String(w))
                : [];
            const pageSetup = this.data && this.data.pageSetup;
            this.liveValues = {
                recordId,
                recordLabel: res.recordLabel || recordId,
                sections: res.sections || {},
                hiddenIds: new Set(res.hiddenSectionIds || []),
                headerMap: mergedBandCellMap(res.header, pageSetup, 'header'),
                footerMap: mergedBandCellMap(res.footer, pageSetup, 'footer'),
                texts,
                warnings
            };
            this.livePopoverOpen = false;
            this.saveLiveRecord(this.templateId, recordId);
        } catch (e) {
            if (seq === this.liveRequestSeq) {
                this.clearLivePreview();
                this.toast('Live data failed', reason(e), 'error');
            }
        } finally {
            if (seq === this.liveRequestSeq) {
                this.liveBusy = false;
            }
        }
    }

    // ----- the real PDF, in a popup so that the builder keeps the whole screen -----
    handlePreview = () => {
        // the popup keeps its own copy of the layout, taken now (with auto/dragged pins resolved for the PDF)
        const { model: resolved } = resolvePinsForSave(this.model, this.measureBlockRects(), this.measurePinHeights());
        return DxcCanvasPreview.open({
            size: 'full',
            label: 'PDF preview',
            templateId: this.templateId,
            objectApiName: this.data.template.relatedTo,
            payloadJson: JSON.stringify(previewPayload(resolved)),
            previewLanguage: this.previewLanguage,
            previewLanguageLabel: this.previewLanguageLabel,
            hideLanguage: !this.showTranslationTools,
            recordId: this.recordId,
            whenRecordChosen: recordId => {
                this.recordId = recordId;
            }
        });
    };
}