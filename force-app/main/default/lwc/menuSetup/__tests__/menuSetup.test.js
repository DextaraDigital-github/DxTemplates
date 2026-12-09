import { createElement } from 'lwc';
import MenuSetup from 'c/menuSetup';

const flush = async () => {
    for (let i = 0; i < 5; i++) {
        // eslint-disable-next-line no-await-in-loop
        await Promise.resolve();
    }
};

describe('c-menu-setup', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
    });

    it('keeps the selected template highlighted when passOn is called with its Id (U43)', async () => {
        const element = createElement('c-menu-setup', { is: MenuSetup });
        element.gridData = [
            { Name: 'a001', label: 'First - v1' },
            { Name: 'a002', label: 'Second - v1' },
            { Name: 'a003', label: 'Third - v1' }
        ];
        document.body.appendChild(element);
        await flush();

        element.passOn(
            [
                { Name: 'a001', label: 'First - v1' },
                { Name: 'a002', label: 'Second (Edited) - v1' },
                { Name: 'a003', label: 'Third - v1' }
            ],
            'a002'
        );
        await flush();

        const rows = element.getRowWrapper();
        expect(rows[0].selected).toBe('');
        expect(rows[1].selected).toBe('active');
        expect(rows[2].selected).toBe('');
    });

    it('highlights the first template when passOn is called without a selectedId', async () => {
        const element = createElement('c-menu-setup', { is: MenuSetup });
        element.gridData = [
            { Name: 'a001', label: 'First - v1' },
            { Name: 'a002', label: 'Second - v1' }
        ];
        document.body.appendChild(element);
        await flush();

        const rows = element.getRowWrapper();
        expect(rows[0].selected).toBe('active');
        expect(rows[1].selected).toBe('');
    });
});
