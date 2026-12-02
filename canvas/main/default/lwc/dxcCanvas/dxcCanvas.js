// PROOF OF CONCEPT: the canvas designer in LWC (folder canvas/, never packaged). Page 1 drawn as the PDF prints it (header, flowing sections, new
// text blocks and freely pinned items), the template's properties and versions, and a popup with the REAL PDF (dxcCanvasPreview). It only reads
// templates; nothing in the template is saved by this screen yet.
import { LightningElement, wire } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import LightningConfirm from 'lightning/confirm';
import getTemplates from '@salesforce/apex/DxcCanvasController.getTemplates';
import getCanvas from '@salesforce/apex/DxcCanvasController.getCanvas';
import DxcCanvasPreview from 'c/dxcCanvasPreview';
import DxcSectionEditor from 'c/dxcSectionEditor';
import DxcTemplateProperties from 'c/dxcTemplateProperties';
import DxcTemplateClone from 'c/dxcTemplateClone';
import DxcPageSettings from 'c/dxcPageSettings';
import DxcWatermark from 'c/dxcWatermark';
import DxcSectionFilter from 'c/dxcSectionFilter';
import activateTemplate from '@salesforce/apex/SaveDocumentTemplate.activateTemplate';
import deleteTemplate from '@salesforce/apex/SaveDocumentTemplate.deleteTemplate';
import deletetemplate from '@salesforce/apex/SaveDocumentTemplatesection.deletetemplate';
import saveItem from '@salesforce/apex/DxcCanvasLayoutController.saveItem';
import deleteItem from '@salesforce/apex/DxcCanvasLayoutController.deleteItem';
import saveSequences from '@salesforce/apex/SaveDocumentTemplatesection.saveDocumentTemplateSectionSequences';
import {
    PAGE, buildModel, refreshSections, layoutSignature, savePlan, orderedSectionIds, moveBlock, addTextBlock, removeBlock, updateBlock, addPinned, updatePinned, setPinImage, sizeAfterChange, resetPinSize, removePinned, previewPayload,
    startsNewPage, zoomFor, stepZoom, pinStyle, draggedTo
} from './canvasModel';

const ATTACH_LABELS = { first: 'First page', every: 'Every page', section: 'With a block' };
const HEADER_MODE_NOTES = { all: 'Header: all pages', first: 'Header: first page only', notFirst: 'Header: all pages except the first' };
const IMAGE_FORMATS = ['.png', '.jpg', '.jpeg', '.gif'];
const BELOW_SCREEN_PX = 52; // room kept under the screen for the Lightning utility bar

const reason = error => (error && error.body && error.body.message) || (error && error.message) || String(error);
const fieldValue = (event, field) => (field === 'keepRatio'
    ? (event.detail && event.detail.checked !== undefined ? event.detail.checked : event.target.checked)
    : (event.detail && event.detail.value !== undefined ? event.detail.value : event.target.value));

export default class DxcCanvas extends LightningElement {
    templates = [];
    templateId;
    data;
    model;
    selectedKey;
    recordId; // the record of the last preview
    error;
    busy = false;
    panel = 'item';
    confirmingDelete = false;
    zoomMode = 'fit';
    middleWidth = 0;
    height;
    fullScreen = false;
    pinRatios = {}; // pin key -> naturalWidth / naturalHeight, kept out of saved model
    written = new WeakMap(); // element -> the HTML put into it

    @wire(getTemplates)
    wiredTemplates({ data, error }) {
        if (data) {
            this.templates = data;
        } else if (error) {
            this.error = reason(error);
        }
    }

    connectedCallback() {
        this.onResize = () => this.measure();
        window.addEventListener('resize', this.onResize);
    }
    disconnectedCallback() {
        window.removeEventListener('resize', this.onResize);
        if (this.observer) {
            this.observer.disconnect();
        }
        this.stopDragging();
    }

    get templateOptions() {
        return this.templates.map(t => ({ value: t.id, label: `${t.name} (v${t.versionNumber || 1}) · ${t.relatedTo}` }));
    }

    handleTemplate(event) {
        return this.loadTemplate(event.detail.value);
    }

    async loadTemplate(templateId) {
        this.templateId = templateId;
        this.busy = true;
        this.error = undefined;
        this.selectedKey = undefined;
        this.recordId = undefined;
        this.pinRatios = {};
        this.confirmingDelete = false;
        try {
            this.data = await getCanvas({ templateId });
            this.model = buildModel(this.data.sections, this.data.pageSetup);
            this.baseline = layoutSignature(this.model);
            this.listTemplate(this.data.template);
        } catch (e) {
            this.error = reason(e);
            this.data = undefined;
            this.model = undefined;
        } finally {
            this.busy = false;
        }
    }

    // The list of templates in the combobox follows what is changed here (it is read once, as it is cached).
    listTemplate(info) {
        const entry = { id: info.id, name: info.name, relatedTo: info.relatedTo, versionNumber: info.versionNumber, active: info.active };
        const known = this.templates.some(t => t.id === info.id);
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
        return this.model.blocks.map((b, index) => ({
            ...b,
            index,
            selected: b.key === this.selectedKey,
            isText: b.type === 'Text',
            breaks: startsNewPage(b),
            css: b.key === this.selectedKey ? 'block selected' : 'block',
            outlineCss: b.key === this.selectedKey ? 'item selected' : 'item',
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
            deleteDisabled: locked,
            deleteTitle: locked ? 'Active templates cannot be changed' : 'Delete section',
            pins: this.model.pinned.filter(p => p.attach === 'section' && p.blockKey === b.key).map(p => this.pinView(p))
        }));
    }
    get pagePins() {
        return this.model.pinned.filter(p => p.attach !== 'section').map(p => this.pinView(p));
    }
    pinView(p) {
        const heightStyle = p.heightMm != null ? `${p.heightMm}mm` : 'auto';
        return {
            ...p,
            label: ATTACH_LABELS[p.attach],
            css: p.key === this.selectedKey ? 'pin selected' : 'pin',
            style: pinStyle(p),
            imageUrl: p.imageId ? `/sfc/servlet.shepherd/version/download/${p.imageId}` : null,
            imageStyle: `width:${p.widthMm}mm; height:${heightStyle};`
        };
    }

    renderedCallback() {
        this.watchSize();
        if (!this.model) {
            return;
        }
        const html = new Map([...this.headerCells, ...this.footerCells, ...this.model.blocks].map(c => [c.key, c.html]));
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
        }
    }
    // The page is zoomed to the width of the middle column, and the screen takes the height left in the window.
    measure() {
        const middle = this.template.querySelector('.middle');
        const shell = this.template.querySelector('.shell');
        if (!middle || !shell) {
            return;
        }
        if (middle.clientWidth && middle.clientWidth !== this.middleWidth) {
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
        return this.model && !this.fullScreen && this.height ? `height:${this.height}px;` : '';
    }
    get zoom() {
        return zoomFor(this.zoomMode, this.middleWidth);
    }
    get zoomLabel() {
        return `${Math.round(this.zoom * 100)}%`;
    }
    get paperStyle() {
        return `zoom:${this.zoom};`;
    }
    handleZoomStep(event) {
        this.zoomMode = stepZoom(this.zoom, Number(event.currentTarget.dataset.step));
    }
    handleZoomFit() {
        this.zoomMode = 'fit';
        this.measure();
    }
    handleFullScreen() {
        this.fullScreen = !this.fullScreen;
    }
    get fullScreenLabel() {
        return this.fullScreen ? 'Exit full screen' : 'Full screen';
    }
    get fullScreenIcon() {
        return this.fullScreen ? 'utility:contract_alt' : 'utility:expand_alt';
    }

    // ----- selecting and changing -----
    handleSelect(event) {
        event.stopPropagation();
        this.selectedKey = event.currentTarget.dataset.key;
        this.panel = 'item';
    }
    handleOutline(event) {
        this.handleSelect(event);
        const block = this.template.querySelector(`.block[data-key="${this.selectedKey}"]`);
        if (block && block.scrollIntoView) {
            block.scrollIntoView({ block: 'nearest' });
        }
    }
    get selectedBlock() {
        return this.model && this.model.blocks.find(b => b.key === this.selectedKey);
    }
    get selectedPin() {
        return this.model && this.model.pinned.find(p => p.key === this.selectedKey);
    }
    get selectedBlockIsSection() {
        return !!this.selectedBlock && !!this.selectedBlock.sectionId && this.selectedBlock.type !== 'Text';
    }
    // a text block is removed for good when the layout is saved; a section is only left out of the preview (it is not deleted)
    get removeLabel() {
        return this.selectedBlockIsText ? 'Remove text block' : 'Leave out of preview';
    }
    get selectedBlockIsText() {
        return this.selectedBlock && this.selectedBlock.type === 'Text';
    }
    get selectedBlockIndex() {
        return this.model && this.selectedBlock ? this.model.blocks.findIndex(b => b.key === this.selectedKey) : -1;
    }
    get selectedMoveUpDisabled() {
        return this.layoutLocked || this.selectedBlockIndex <= 0;
    }
    get selectedMoveDownDisabled() {
        return this.layoutLocked || this.selectedBlockIndex < 0 || this.selectedBlockIndex >= this.model.blocks.length - 1;
    }
    get selectedMoveUpTitle() {
        return this.layoutLocked ? 'Active templates cannot be changed' : 'Move up';
    }
    get selectedMoveDownTitle() {
        return this.layoutLocked ? 'Active templates cannot be changed' : 'Move down';
    }
    get nothingSelected() {
        return !this.selectedBlock && !this.selectedPin;
    }
    get attachOptions() {
        return Object.keys(ATTACH_LABELS).map(value => ({ value, label: ATTACH_LABELS[value] }));
    }
    get blockOptions() {
        return this.model.blocks.map(b => ({ value: b.key, label: b.name }));
    }
    get pinToBlock() {
        return this.selectedPin && this.selectedPin.attach === 'section';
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

    handleAddText() {
        this.model = addTextBlock(this.model, this.selectedBlock ? this.selectedKey : null);
        this.panel = 'item';
    }
    handleAddPin() {
        this.model = addPinned(this.model);
        this.selectedKey = this.model.pinned[this.model.pinned.length - 1].key;
        this.panel = 'item';
    }
    handleBlockText(event) {
        this.model = updateBlock(this.model, this.selectedKey, { text: event.target.value });
    }
    handleNewPage(event) {
        this.model = updateBlock(this.model, this.selectedKey, { newPage: event.target.checked });
    }
    stopToolbarBubble(event) {
        event.stopPropagation();
    }
    handleMoveUp() {
        return this.shift(-1);
    }
    handleMoveDown() {
        return this.shift(1);
    }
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
            const saved = (this.data && this.data.sections ? this.data.sections : []).filter(s => s.layoutDetails).map(s => s.id);
            const plan = savePlan(this.model, saved);
            if (plan.remove.length === 0 && plan.saves.length === 0) {
                this.baseline = layoutSignature(this.model);
            }
        } catch (e) {
            this.error = reason(e);
        } finally {
            this.busy = false;
        }
    }
    handleFilterBlock() {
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
            whenSaved: () => this.reload()
        });
    }
    async handleDeleteBlock() {
        const block = this.selectedBlock;
        if (this.layoutLocked || !block) {
            return;
        }
        const idx = this.model.blocks.findIndex(b => b.key === block.key);
        const nextBlock = this.model.blocks[idx + 1] || this.model.blocks[idx - 1];
        if (!block.sectionId) {
            this.model = removeBlock(this.model, block.key);
            this.selectedKey = nextBlock ? nextBlock.key : undefined;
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
            this.model = removeBlock(this.model, block.key);
            this.selectedKey = nextBlock ? nextBlock.key : undefined;
            await this.reload();
        } catch (e) {
            this.error = reason(e);
        } finally {
            this.busy = false;
        }
    }
    handleRemoveBlock() {
        this.model = removeBlock(this.model, this.selectedKey);
        this.selectedKey = undefined;
    }
    handlePinChange(event) {
        const field = event.target.dataset.field;
        const value = fieldValue(event, field);
        if (field === 'widthMm' || field === 'heightMm') {
            const raw = value === null || value === undefined ? '' : String(value).trim();
            const num = Number(raw);
            if (!raw || !Number.isFinite(num) || num < 5 || num > 400) {
                return;
            }
            const changes = sizeAfterChange(this.selectedPin, field, num, this.selectedPinHasImage ? this.pinRatios[this.selectedKey] : null);
            this.model = updatePinned(this.model, this.selectedKey, changes);
            return;
        }
        if (field === 'xMm' || field === 'yMm') {
            const raw = value === null || value === undefined ? '' : String(value).trim();
            const num = Number(raw);
            const max = field === 'xMm' ? Math.max(0, PAGE.widthMm - this.selectedPin.widthMm) : PAGE.heightMm - 5;
            if (!raw || !Number.isFinite(num) || num < 0 || num > max) {
                return;
            }
            this.model = updatePinned(this.model, this.selectedKey, { [field]: num });
            return;
        }
        const changes = { [field]: value };
        if (field === 'attach' && value === 'section' && !this.selectedPin.blockKey && this.model.blocks.length) {
            changes.blockKey = this.model.blocks[0].key;
        }
        this.model = updatePinned(this.model, this.selectedKey, changes);
    }
    handlePinBlur(event) {
        if (!this.selectedPin) {
            return;
        }
        const field = event.target.dataset.field;
        const value = fieldValue(event, field);
        const raw = value === null || value === undefined ? '' : String(value).trim();
        const ratio = this.selectedPinHasImage ? this.pinRatios[this.selectedKey] : null;
        if (field === 'widthMm') {
            const num = Number(raw);
            const next = !raw ? 5 : Number.isFinite(num) ? num : this.selectedPin.widthMm;
            const changes = sizeAfterChange(this.selectedPin, 'widthMm', next <= 0 ? 5 : next, ratio);
            this.model = updatePinned(this.model, this.selectedKey, changes);
            event.target.value = this.selectedPin.widthMm;
            return;
        }
        if (field === 'heightMm') {
            if (!raw) {
                this.model = updatePinned(this.model, this.selectedKey, sizeAfterChange(this.selectedPin, 'heightMm', '', ratio));
                event.target.value = '';
                return;
            }
            const num = Number(raw);
            if (Number.isFinite(num)) {
                const clamped = Math.max(5, Math.min(Math.round(num), 400));
                this.model = updatePinned(this.model, this.selectedKey, sizeAfterChange(this.selectedPin, 'heightMm', clamped, ratio));
            }
            event.target.value = this.selectedPinHeightValue;
            return;
        }
        if (field === 'xMm' || field === 'yMm') {
            const num = Number(raw);
            const next = !raw ? 0 : Number.isFinite(num) ? num : this.selectedPin[field];
            this.model = updatePinned(this.model, this.selectedKey, { [field]: next });
            event.target.value = this.selectedPin[field];
        }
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
    handleRemovePin() {
        this.model = removePinned(this.model, this.selectedKey);
        this.selectedKey = undefined;
    }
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

    // ----- editing a section in the existing section editors (a popup); the canvas follows what is saved -----
    openEditor(options) {
        return DxcSectionEditor.open({
            size: 'full',
            label: 'Section editor',
            templateInfo: this.data.template,
            whenChanged: () => this.reload(),
            ...options
        });
    }
    asSection(b) {
        return { id: b.sectionId, type: b.type, name: b.name, sequence: b.sequence };
    }
    handleEditSection() {
        return this.openEditor({ section: this.asSection(this.selectedBlock) });
    }
    handleBlockDouble(event) {
        const block = this.model.blocks.find(b => b.key === event.currentTarget.dataset.key);
        if (block && block.sectionId) {
            this.selectedKey = block.key;
            return this.openEditor({ section: this.asSection(block) });
        }
        return undefined;
    }
    handleEditHeader() {
        return this.model.page.headerSection ? this.openEditor({ section: this.model.page.headerSection }) : undefined;
    }
    handleEditFooter() {
        return this.model.page.footerSection ? this.openEditor({ section: this.model.page.footerSection }) : undefined;
    }
    // the strips beside the page: edit the header or footer, or add it when the template has none
    get headerStripLabel() {
        return this.model.page.headerSection ? 'Edit header' : 'Add header';
    }
    get headerModeNote() {
        return this.model.page.headerSection ? HEADER_MODE_NOTES[this.model.page.headerMode || 'all'] : null;
    }
    get footerStripLabel() {
        return this.model.page.footerSection ? 'Edit footer' : 'Add footer';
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
    handleAddSection(event) {
        const position = Math.max(-1, ...this.data.sections.map(s => s.sequence)) + 1;
        return this.openEditor({ newType: event.detail.value, position });
    }
    // ----- saving the layout: text blocks and pinned items are saved as sections (DxcCanvasLayoutController), the order of everything with the designer's Apex -----
    get layoutChanged() {
        return !!this.model && layoutSignature(this.model) !== this.baseline;
    }
    get layoutLocked() {
        return !!this.data.template.active || !!this.data.template.previouslyActive;
    }
    get layoutTitle() {
        return this.layoutLocked ? 'A template that is or was active cannot be changed. Make a new version first.' : 'Save the text blocks, the pinned items and the order of the sections in the template';
    }
    async handleSaveLayout() {
        this.busy = true;
        this.error = undefined;
        try {
            const templateId = this.templateId;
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
            const order = orderedSectionIds(this.model, ids);
            await saveSequences({ allSectionRecords: order.map((id, index) => ({ Id: id, DxCPQ__Sequence__c: index })) });
            await this.loadTemplate(templateId);
        } catch (e) {
            this.error = reason(e);
        } finally {
            this.busy = false;
        }
    }
    // The saved template again, with the arrangement made on the canvas kept.
    async reload() {
        try {
            const data = await getCanvas({ templateId: this.templateId });
            this.data = data;
            this.model = refreshSections(this.model, data.sections, data.pageSetup);
            this.listTemplate(data.template);
        } catch (e) {
            this.error = reason(e);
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
            this.draggedKey = undefined;
        }
    }

    // ----- drag a pinned item freely -----
    handlePinDown(event) {
        event.preventDefault();
        event.stopPropagation();
        const key = event.currentTarget.dataset.key;
        this.selectedKey = key;
        this.panel = 'item';
        const pin = this.model.pinned.find(p => p.key === key);
        const start = { x: event.clientX, y: event.clientY, xMm: pin.xMm, yMm: pin.yMm };
        const zoom = this.zoom;
        this.stopDragging();
        this.onMove = move => {
            this.model = updatePinned(this.model, key, draggedTo(start, move.clientX - start.x, move.clientY - start.y, zoom));
        };
        this.onUp = () => this.stopDragging();
        window.addEventListener('mousemove', this.onMove);
        window.addEventListener('mouseup', this.onUp);
    }
    stopDragging() {
        if (this.onMove) {
            window.removeEventListener('mousemove', this.onMove);
            window.removeEventListener('mouseup', this.onUp);
            this.onMove = undefined;
        }
    }

    // ----- panels -----
    handlePanel(event) {
        this.panel = event.currentTarget.dataset.panel;
    }
    get showItem() {
        return this.panel === 'item';
    }
    get showTemplate() {
        return this.panel === 'template';
    }
    get itemVariant() {
        return this.showItem ? 'brand' : 'neutral';
    }
    get templateVariant() {
        return this.showTemplate ? 'brand' : 'neutral';
    }
    get statusText() {
        return this.data.template.active ? 'Active' : 'Not active';
    }
    get processText() {
        const t = this.data.template;
        return t.processType ? `${t.processType}: ${t.processName}` : 'None';
    }
    get watermarkText() {
        return this.data.template.hasWatermark ? 'Yes' : 'No';
    }
    get versions() {
        return this.data.versions.map(v => ({ ...v, label: `Version ${v.versionNumber}${v.active ? ' (active)' : ''}${v.id === this.templateId ? ' · shown' : ''}` }));
    }
    handleVersion(event) {
        return this.loadTemplate(event.currentTarget.dataset.id);
    }

    // ----- the template: properties, activate, clone (Save As), delete; they work with the designer's own Apex and components -----
    handleProperties() {
        return DxcTemplateProperties.open({ size: 'medium', templateInfo: this.data.template, whenChanged: () => this.reload() });
    }
    // A popup cannot show a toast itself, so it is given this function.
    toast = (title, message, variant) => this.dispatchEvent(new ShowToastEvent({ title, message, variant }));
    handlePageSettings() {
        return DxcPageSettings.open({
            size: 'large',
            templateInfo: this.data.template,
            hasFirstHeader: this.model.page.hasFirstHeader,
            whenSaved: () => this.reload(),
            notify: this.toast
        });
    }
    handleWatermark() {
        return DxcWatermark.open({ size: 'large', templateInfo: this.data.template, whenSaved: () => this.reload(), notify: this.toast });
    }
    handleClone() {
        return DxcTemplateClone.open({ size: 'medium', templateInfo: this.data.template, whenCreated: made => this.loadTemplate(made.id) });
    }
    get activateLabel() {
        return this.data.template.active ? 'Deactivate' : 'Activate';
    }
    async handleActivate() {
        this.busy = true;
        this.error = undefined;
        try {
            await activateTemplate({ templateId: this.templateId, parentId: this.data.template.parentTemplateId, isActive: !this.data.template.active });
            await this.reload();
        } catch (e) {
            this.error = reason(e);
        } finally {
            this.busy = false;
        }
    }
    handleDelete() {
        this.confirmingDelete = true;
    }
    handleCancelDelete() {
        this.confirmingDelete = false;
    }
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
            this.confirmingDelete = false;
        } catch (e) {
            this.error = reason(e);
        } finally {
            this.busy = false;
        }
    }

    // ----- the real PDF, in a popup so that the builder keeps the whole screen -----
    handlePreview() {
        // the popup keeps its own copy of the layout, taken now
        return DxcCanvasPreview.open({
            size: 'full',
            label: 'PDF preview',
            templateId: this.templateId,
            objectApiName: this.data.template.relatedTo,
            payloadJson: JSON.stringify(previewPayload(this.model)),
            recordId: this.recordId,
            whenRecordChosen: recordId => {
                this.recordId = recordId;
            }
        });
    }
}
