import { buildDocumentName, pickInitialTemplate, readRecentTemplates, rememberTemplate, templateLabel } from '../runtimeUtils';

const templates = [{ id: 'a1', name: 'Customer Proposal' }, { id: 'a2', name: 'Order Summary' }];

describe('runtimeUtils', () => {
    afterEach(() => {
        window.localStorage.clear();
        jest.restoreAllMocks();
    });

    it('remembers templates per object, newest first, without repeats', () => {
        rememberTemplate('Account', 'a1');
        rememberTemplate('Account', 'a2');
        rememberTemplate('Account', 'a1');
        rememberTemplate('Contact', 'a9');
        expect(readRecentTemplates('Account')).toEqual(['a1', 'a2']);
        expect(readRecentTemplates('Contact')).toEqual(['a9']);
    });

    it('keeps only the latest five', () => {
        ['a', 'b', 'c', 'd', 'e', 'f'].forEach(id => rememberTemplate('Account', id));
        expect(readRecentTemplates('Account')).toEqual(['f', 'e', 'd', 'c', 'b']);
    });

    it('survives a storage that is blocked or holds rubbish', () => {
        jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
        jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
        expect(readRecentTemplates('Account')).toEqual([]);
        expect(() => rememberTemplate('Account', 'a1')).not.toThrow();
        jest.restoreAllMocks();
        window.localStorage.setItem('dxt.templates.Account', '{not json');
        expect(readRecentTemplates('Account')).toEqual([]);
        window.localStorage.setItem('dxt.templates.Account', '{"a":1}');
        expect(readRecentTemplates('Account')).toEqual([]);
    });

    it('ignores a missing object name or template id', () => {
        rememberTemplate(undefined, 'a1');
        rememberTemplate('Account', undefined);
        expect(readRecentTemplates(undefined)).toEqual([]);
        expect(readRecentTemplates('Account')).toEqual([]);
    });

    it('picks last used, then the admin template, then the only template', () => {
        rememberTemplate('Account', 'gone');
        expect(pickInitialTemplate(templates, 'Account', 'order')).toBe('a2');
        expect(pickInitialTemplate(templates, 'Account', 'Customer Proposal')).toBe('a1');
        rememberTemplate('Account', 'a2');
        expect(pickInitialTemplate(templates, 'Account', 'Customer Proposal')).toBe('a2');
        expect(pickInitialTemplate(templates, 'Contact', undefined)).toBeUndefined();
        expect(pickInitialTemplate([templates[0]], 'Contact', undefined)).toBe('a1');
        expect(pickInitialTemplate(templates, 'Contact', 'nothing like it')).toBeUndefined();
    });

    it('labels a template with its version when it has one', () => {
        expect(templateLabel({ name: 'A', version: 2 })).toBe('A (v2)');
        expect(templateLabel({ name: 'A' })).toBe('A');
    });

    it('builds the document name from template, record and date', () => {
        expect(buildDocumentName('Proposal', 'Acme', new Date(2026, 11, 15))).toBe('Proposal - Acme - 15 Dec 2026');
        expect(buildDocumentName('Proposal', '', new Date(2026, 11, 15))).toBe('Proposal - 15 Dec 2026');
    });
});
