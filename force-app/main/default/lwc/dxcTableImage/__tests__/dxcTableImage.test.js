import { createElement } from 'lwc';
import DxcTableImage from 'c/dxcTableImage';
import getContentVersions from '@salesforce/apex/FooterClass.getContentVersions';
import getSearchedContentVersions from '@salesforce/apex/FooterClass.getSearchedContentVersions';

jest.mock(
    '@salesforce/apex/FooterClass.getContentVersions',
    () => ({ default: jest.fn() }),
    { virtual: true }
);
jest.mock(
    '@salesforce/apex/FooterClass.getSearchedContentVersions',
    () => ({ default: jest.fn() }),
    { virtual: true }
);

const flush = () => Promise.resolve().then(() => Promise.resolve()).then(() => Promise.resolve());

describe('c-dxc-table-image', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        getContentVersions.mockResolvedValue([{ Id: '068ABC000000001', Title: 'Product photo' }]);
    });

    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
    });

    it('searches content versions and returns the selected id with the chosen dimensions', async () => {
        getSearchedContentVersions.mockResolvedValue([{ Id: '068DEF000000001', Title: 'Filtered photo' }]);
        const whenInsert = jest.fn();
        const element = createElement('c-dxc-table-image', { is: DxcTableImage });
        element.whenInsert = whenInsert;
        document.body.appendChild(element);
        await flush();

        const search = element.shadowRoot.querySelector('lightning-input');
        search.value = 'Filtered';
        search.dispatchEvent(new CustomEvent('change', { bubbles: true }));
        await flush();
        expect(getSearchedContentVersions).toHaveBeenCalledWith({ searchlabel: 'Filtered' });

        element.shadowRoot.querySelector('[data-image-id="068DEF000000001"]').click();
        const height = element.shadowRoot.querySelector('[data-dimension="height"]');
        height.value = '125';
        height.dispatchEvent(new CustomEvent('change', { bubbles: true }));
        element.shadowRoot.querySelector('lightning-button[title="Insert image"]').click();

        expect(whenInsert).toHaveBeenCalledWith({ id: '068DEF000000001', width: 200, height: 125 });
    });
});
