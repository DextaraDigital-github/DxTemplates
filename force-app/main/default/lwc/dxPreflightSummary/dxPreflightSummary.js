import { LightningElement, api } from 'lwc';
import { summarize } from 'c/dxPreflightUtils';

// "Check before you generate": what the pre-flight check found, in the panel above the Generate button. Never blocks.
export default class DxPreflightSummary extends LightningElement {
    @api result;
    @api loading = false;
    // Salesforce mobile app: one short line, details on a tap
    @api compact = false;
    expanded = false;

    get summary() {
        return summarize(this.result);
    }

    get visible() {
        return this.loading || this.summary.enabled;
    }

    get isClean() {
        return !this.loading && this.summary.clean;
    }

    get hasFindings() {
        return !this.loading && this.summary.enabled && !this.summary.clean;
    }

    get lines() {
        return this.summary.lines.map(l => ({ ...l, className: 'dx-pf-line dx-pf-line_' + l.kind }));
    }

    get headline() {
        return this.summary.headline;
    }

    get showDetails() {
        return !this.compact || this.expanded;
    }

    get hasErrors() {
        return this.summary.lines.some(l => l.kind === 'error');
    }

    get boxClass() {
        return 'dx-pf ' + (this.isClean ? 'dx-pf_ok' : 'dx-pf_warn');
    }

    get toggleLabel() {
        return this.expanded ? 'Hide details' : 'Tap to see details';
    }

    handleToggle() {
        this.expanded = !this.expanded;
    }
}
