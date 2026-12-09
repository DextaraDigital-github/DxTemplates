import { createElement } from 'lwc';
import SearchCategory from 'c/searchCategory';

const flush = () => Promise.resolve();

function mount(props = {}) {
    const element = createElement('c-search-category', { is: SearchCategory });
    Object.assign(element, {
        label: 'Select the Related Object',
        searchtext: 'Select the Related Object',
        options: [
            { label: 'Contact', value: 'Contact' },
            { label: 'Opportunity Product', value: 'OpportunityLineItem' },
            { label: 'Quote Line Item', value: 'QuoteLineItem' }
        ],
        ...props
    });
    document.body.appendChild(element);
    return element;
}

describe('c-search-category', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
    });

    it('filters options by substring on label or API value starting from the first character (U20)', async () => {
        const element = mount();
        await flush();

        const input = element.shadowRoot.querySelector('lightning-input.inputBox');
        input.dispatchEvent(new CustomEvent('click'));
        await flush();
        expect(element.shadowRoot.querySelectorAll('li.eachItem')).toHaveLength(3);

        // Matches substring anywhere in label ("Product")
        input.value = 'Product';
        input.dispatchEvent(new CustomEvent('input'));
        input.dispatchEvent(new CustomEvent('keyup'));
        await flush();
        let items = [...element.shadowRoot.querySelectorAll('li.eachItem')].map(li => li.dataset.id);
        expect(items).toEqual(['OpportunityLineItem']);

        // Matches API name substring ("QuoteLine") on single-char or multi-char search
        input.value = 'QuoteLine';
        input.dispatchEvent(new CustomEvent('keyup'));
        await flush();
        items = [...element.shadowRoot.querySelectorAll('li.eachItem')].map(li => li.dataset.id);
        expect(items).toEqual(['QuoteLineItem']);

        // Shows "No results" when nothing matches
        input.value = 'Zebra';
        input.dispatchEvent(new CustomEvent('keyup'));
        await flush();
        expect(element.shadowRoot.querySelector('.slds-listbox').textContent).toContain("No results found for 'Zebra'");
    });

    it('updates options dynamically via setter and selects matching value via setupOptions (U20)', async () => {
        const element = mount({ options: [] });
        await flush();

        element.options = [
            { label: 'Asset', value: 'Asset' },
            { label: 'Case', value: 'Case' }
        ];
        element.setupOptions([{ label: 'Case', value: 'Case', selected: true }]);
        await flush();

        expect(element.shadowRoot.querySelector('.slds-combobox__input-value .slds-truncate').textContent).toBe('Case');
    });
});
