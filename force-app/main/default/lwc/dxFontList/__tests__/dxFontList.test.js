import listFonts from '@salesforce/apex/DxFontController.listFonts';
import { loadCustomFamilies, resetFontCache } from '../dxFontList';

jest.mock('@salesforce/apex/DxFontController.listFonts', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });

describe('dxFontList', () => {
    beforeEach(() => {
        resetFontCache();
        jest.clearAllMocks();
    });

    it('returns sorted family names for families that have at least one face', async () => {
        listFonts.mockResolvedValue([
            { familyName: 'Roboto', faces: [{ id: 'f1', face: 'Regular' }] },
            { familyName: 'EmptyFamily', faces: [] },
            { familyName: 'NoFaces' },
            { familyName: 'Acme Serif', faces: [{ id: 'f2', face: 'Regular' }] }
        ]);

        const result = await loadCustomFamilies();

        expect(result).toEqual(['Acme Serif', 'Roboto']);
    });

    it('caches the promise across calls until resetFontCache is called', async () => {
        listFonts.mockResolvedValue([{ familyName: 'Roboto', faces: [{ id: 'f1', face: 'Regular' }] }]);

        const first = await loadCustomFamilies();
        const second = await loadCustomFamilies();

        expect(first).toEqual(['Roboto']);
        expect(second).toEqual(['Roboto']);
        expect(listFonts).toHaveBeenCalledTimes(1);

        resetFontCache();
        listFonts.mockResolvedValue([{ familyName: 'Lato', faces: [{ id: 'f2', face: 'Regular' }] }]);

        const third = await loadCustomFamilies();
        expect(third).toEqual(['Lato']);
        expect(listFonts).toHaveBeenCalledTimes(2);
    });

    it('returns an empty array without rejecting when listFonts fails', async () => {
        listFonts.mockRejectedValue(new Error('Network error'));

        await expect(loadCustomFamilies()).resolves.toEqual([]);
    });

    it('returns an empty array when listFonts returns a non-array', async () => {
        listFonts.mockResolvedValue(null);

        await expect(loadCustomFamilies()).resolves.toEqual([]);
    });
});
