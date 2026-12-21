import { summarize } from '../dxPreflightUtils';

describe('summarize', () => {
    it('is off when the check is switched off or gave no answer', () => {
        expect(summarize(undefined).enabled).toBe(false);
        expect(summarize({ enabled: false, blankFields: [{ token: 'x' }] }).enabled).toBe(false);
    });

    it('is clean when nothing was found', () => {
        const s = summarize({ enabled: true });
        expect(s).toMatchObject({ enabled: true, clean: true, count: 0, headline: '' });
    });

    it('describes each kind of finding in plain words', () => {
        const s = summarize({
            enabled: true,
            blankFields: [{ token: 'Account.Industry' }, { token: 'Owner.Phone' }],
            hiddenSections: [{ name: 'Discount note' }],
            emptyLists: [{ sectionName: 'Products' }],
            missingTranslations: ['Total'],
            missingImages: [{ sectionName: 'Logo' }, { sectionName: 'Logo' }],
            warnings: ['Large document'],
            errors: ['Wrong record type']
        });
        const text = s.lines.map(l => l.text);
        expect(text).toContain('Wrong record type');
        expect(text).toContain('2 empty values: Account.Industry, Owner.Phone');
        expect(text).toContain('1 section skipped by its rule: Discount note');
        expect(text).toContain('1 list with no rows: Products');
        expect(text).toContain('1 word without a translation: Total');
        expect(text).toContain('2 pictures could not be found: Logo');
        expect(text).toContain('Large document');
        expect(s.clean).toBe(false);
        expect(s.headline).toBe('The check could not finish, 2 empty values, 1 section skipped, 1 empty list, 1 missing word, 2 missing pictures, 1 warning');
        expect(s.lines[0].kind).toBe('error');
    });

    it('shortens long lists', () => {
        const s = summarize({ enabled: true, blankFields: ['a', 'b', 'c', 'd', 'e', 'f'].map(token => ({ token })), hiddenSections: [{ name: 'A' }, { name: 'B' }] });
        expect(s.lines[0].text).toBe('6 empty values: a, b, c, d and 2 more');
        expect(s.lines[1].text).toContain('2 sections skipped by their rules');
    });
});
