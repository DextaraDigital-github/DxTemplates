import { LightningElement, api } from 'lwc';

const MAX_CARDS = 6;

// What the designer shows when no template is open: a hint, New and Import, and the templates the user worked on lately as cards.
// It only reports what was chosen (events); the canvas owns the logic (create, import, open with the unsaved-changes question).
export default class DxcStartScreen extends LightningElement {
    @api templates = [];
    @api recentIds = [];
    @api drawerOpen = false;

    get hostClass() {
        return this.drawerOpen ? 'start with-drawer' : 'start';
    }
    // the templates this user opened most recently; with no history (or none left), the most recently changed ones
    get recent() {
        const byId = new Map((this.templates || []).map(template => [template.id, template]));
        const own = (this.recentIds || []).map(id => byId.get(id)).filter(Boolean).slice(0, MAX_CARDS);
        if (own.length) {
            return { fromHistory: true, list: own };
        }
        const changed = [...(this.templates || [])]
            .sort((a, b) => String(b.lastModified || '').localeCompare(String(a.lastModified || '')) || String(a.name || '').localeCompare(String(b.name || '')))
            .slice(0, MAX_CARDS);
        return { fromHistory: false, list: changed };
    }
    get heading() {
        return this.recent.fromHistory ? 'Recent templates' : 'Recently changed templates';
    }
    get hasCards() {
        return this.recent.list.length > 0;
    }
    get cards() {
        return this.recent.list.map(template => {
            const changed = template.lastModified ? new Date(template.lastModified) : undefined;
            const valid = changed && !isNaN(changed.getTime());
            return {
                id: template.id,
                name: template.name,
                relatedTo: template.relatedTo,
                badge: `v${template.versionNumber || 1} ${template.active ? 'Active' : 'Draft'}`,
                badgeClass: template.active ? 'badge badge-active' : 'badge badge-draft',
                changedText: valid ? `Last changed ${changed.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}${template.lastModifiedBy ? ' by ' + template.lastModifiedBy : ''}` : '',
                title: `Open ${template.name} (v${template.versionNumber || 1}, ${template.active ? 'Active' : 'Draft'})`
            };
        });
    }

    handleNew = () => this.dispatchEvent(new CustomEvent('new'));
    handleImport = () => this.dispatchEvent(new CustomEvent('import'));
    handleFonts = () => this.dispatchEvent(new CustomEvent('fonts'));
    handleCard(event) {
        this.dispatchEvent(new CustomEvent('select', { detail: { id: event.currentTarget.dataset.id } }));
    }
}
