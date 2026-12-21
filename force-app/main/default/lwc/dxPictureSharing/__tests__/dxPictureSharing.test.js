import getPictures from '@salesforce/apex/DxPictureSharingController.getPictures';
import DxPictureSharingModal from 'c/dxPictureSharingModal';
import { askPictureSharing, sharingWarning } from 'c/dxPictureSharing';

jest.mock('@salesforce/apex/DxPictureSharingController.getPictures', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxPictureSharingController.activate', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });

const picture = (access, canShare = true) => ({ documentId: canShare ? '069A' : undefined, access, canShare, places: [] });

describe('c-dx-picture-sharing', () => {
    let open;
    beforeEach(() => {
        open = jest.spyOn(DxPictureSharingModal, 'open');
    });
    afterEach(() => jest.restoreAllMocks());

    it('shows no step when there are no pictures or all are already shared with everyone', async () => {
        getPictures.mockResolvedValueOnce([]).mockResolvedValueOnce([picture('ALL')]);
        expect(await askPictureSharing('a0T', 'Quote')).toEqual({ review: false });
        expect(await askPictureSharing('a0T', 'Quote')).toEqual({ review: false });
        expect(open).not.toHaveBeenCalled();
    });

    it('shows the step when a picture needs sharing or cannot be opened, and reports a cancel', async () => {
        getPictures.mockResolvedValueOnce([picture('INTERNAL')]).mockResolvedValueOnce([picture(undefined, false)]);
        open.mockResolvedValueOnce(undefined).mockResolvedValueOnce({ choices: [], skipped: false });
        expect(await askPictureSharing('a0T', 'Quote')).toEqual({ cancelled: true });
        expect(await askPictureSharing('a0T', 'Quote')).toEqual({ review: true, choices: [], skipped: false, unreachable: 1 });
    });

    it('words the warning after activation', () => {
        expect(sharingWarning({ skipped: false, unreachable: 0 }, { failed: [] })).toBeUndefined();
        expect(sharingWarning({ skipped: true }, { failed: [] })).toContain('not changed');
        const text = sharingWarning({ unreachable: 1 }, { failed: [{ name: 'a.png', message: 'No access' }] });
        expect(text).toContain('a.png (No access)');
        expect(text).toContain('1 picture(s) you cannot open');
    });
});
