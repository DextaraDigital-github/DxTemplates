import { LightningElement, api } from 'lwc';
import { record } from './recorder';

export default class DxcTableEditorStub extends LightningElement {
    @api selectedObjectName;
    @api rowcount;
    @api sectiontype;
    @api sectionrecordid;
    @api documenttemplaterecordid;
    @api documenttemplaterecord;
    @api hideVisibilityFilter = false;
    @api hideActionButtons = false;
    @api get dirty() { return false; }

    @api handleActivateTemplate(...args) { record('dxcTable', 'handleActivateTemplate', args); }
    @api loadsectionsectionvaluesforedit(...args) { record('dxcTable', 'loadsectionsectionvaluesforedit', args); }
    @api resetvaluesonchildcmp(...args) { record('dxcTable', 'resetvaluesonchildcmp', args); }
    @api assignDocTempId(...args) { record('dxcTable', 'assignDocTempId', args); }
    @api save(...args) { record('dxcTable', 'save', args); return Promise.resolve(); }
}
