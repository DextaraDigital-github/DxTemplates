import { createElement } from 'lwc';
import DxcIconButton from 'c/dxcIconButton';

const flush = () => Promise.resolve().then(() => Promise.resolve());

const mount = (props = {}) => {
    const element = createElement('c-dxc-icon-button', { is: DxcIconButton });
    Object.assign(element, props);
    document.body.appendChild(element);
    return element;
};

describe('c-dxc-icon-button', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('renders icon, label, native title, and aria-label', async () => {
        const element = mount({
            icon: 'utility:settings',
            label: 'Settings',
            tooltip: 'Template details and settings',
            variant: 'border'
        });
        await flush();

        const btn = element.shadowRoot.querySelector('button');
        const icon = element.shadowRoot.querySelector('lightning-icon');
        const label = element.shadowRoot.querySelector('.label');

        expect(btn).not.toBeNull();
        expect(icon).not.toBeNull();
        expect(icon.iconName).toBe('utility:settings');
        expect(label).not.toBeNull();
        expect(label.textContent).toBe('Settings');
        expect(btn.title).toBe('Template details and settings');
        expect(btn.getAttribute('aria-label')).toBe('Settings');
    });

    it('falls back to label for title and aria-label when tooltip is omitted', async () => {
        const element = mount({
            icon: 'utility:add',
            label: 'Zoom in'
        });
        await flush();

        const btn = element.shadowRoot.querySelector('button');
        expect(btn.title).toBe('Zoom in');
        expect(btn.getAttribute('aria-label')).toBe('Zoom in');
    });

    const focusByKeyboard = (btn) => {
        btn.matches = () => true; // :focus-visible
        btn.dispatchEvent(new CustomEvent('focus'));
    };

    it('adds expanded state on hover and keyboard focus and removes it on leave/blur', async () => {
        const element = mount({
            icon: 'utility:page',
            label: 'Page'
        });
        await flush();

        const wrap = element.shadowRoot.querySelector('.wrap');
        const btn = element.shadowRoot.querySelector('button');
        expect(btn.classList.contains('expand')).toBe(true);
        expect(btn.classList.contains('expanded')).toBe(false);

        wrap.dispatchEvent(new CustomEvent('mouseenter'));
        await flush();
        expect(btn.classList.contains('expanded')).toBe(true);

        wrap.dispatchEvent(new CustomEvent('mouseleave'));
        await flush();
        expect(btn.classList.contains('expanded')).toBe(false);

        focusByKeyboard(btn);
        await flush();
        expect(btn.classList.contains('expanded')).toBe(true);

        btn.dispatchEvent(new CustomEvent('blur'));
        await flush();
        expect(btn.classList.contains('expanded')).toBe(false);
    });

    it('B1: a mouse click does not leave the button expanded after the pointer leaves (it would cover its neighbour)', async () => {
        const element = mount({ icon: 'utility:page', label: 'Page' });
        await flush();
        const wrap = element.shadowRoot.querySelector('.wrap');
        const btn = element.shadowRoot.querySelector('button');

        // a real mouse click: mouseenter, mousedown, focus (given by the click), click, then the pointer leaves
        wrap.dispatchEvent(new CustomEvent('mouseenter'));
        btn.dispatchEvent(new CustomEvent('mousedown'));
        btn.dispatchEvent(new CustomEvent('focus'));
        btn.click();
        wrap.dispatchEvent(new CustomEvent('mouseleave'));
        await flush();
        expect(btn.classList.contains('expanded')).toBe(false);

        // keyboard focus (no mousedown before it) still expands
        focusByKeyboard(btn);
        await flush();
        expect(btn.classList.contains('expanded')).toBe(true);
    });

    it('focus that is not keyboard focus (restored after a dialog closed) does not expand the label over its neighbour', async () => {
        const element = mount({ icon: 'utility:page', label: 'Page' });
        await flush();
        const btn = element.shadowRoot.querySelector('button');
        btn.matches = () => false; // :focus-visible is false for programmatic focus after a mouse click
        btn.dispatchEvent(new CustomEvent('focus'));
        await flush();
        expect(btn.classList.contains('expanded')).toBe(false);
    });

    it('calls whenClick on click when enabled and blocks click when disabled', async () => {
        const whenClick = jest.fn();
        const element = mount({
            icon: 'utility:preview',
            label: 'Preview PDF',
            whenClick
        });
        await flush();

        const btn = element.shadowRoot.querySelector('button');
        btn.click();
        expect(whenClick).toHaveBeenCalledTimes(1);

        element.click();
        expect(whenClick).toHaveBeenCalledTimes(2);

        element.disabled = true;
        await flush();
        expect(btn.disabled).toBe(true);

        btn.click();
        element.click();
        expect(whenClick).toHaveBeenCalledTimes(2);
    });

    it('supports chip mode for dense toolbars without widening', async () => {
        const element = mount({
            icon: 'utility:edit',
            label: 'Edit',
            tooltip: 'Edit the content of this section',
            mode: 'chip',
            size: 'small'
        });
        await flush();

        const wrap = element.shadowRoot.querySelector('.wrap');
        const btn = element.shadowRoot.querySelector('button');
        const chip = element.shadowRoot.querySelector('.chip');

        expect(btn.classList.contains('expand')).toBe(false);
        expect(btn.classList.contains('chip-mode')).toBe(true);
        expect(chip).not.toBeNull();
        expect(chip.textContent).toBe('Edit');
        expect(wrap.classList.contains('chip-visible')).toBe(false);

        wrap.dispatchEvent(new CustomEvent('mouseenter'));
        await flush();
        expect(wrap.classList.contains('chip-visible')).toBe(true);
        expect(btn.classList.contains('expanded')).toBe(false);

        wrap.dispatchEvent(new CustomEvent('mouseleave'));
        await flush();
        expect(wrap.classList.contains('chip-visible')).toBe(false);

        btn.dispatchEvent(new CustomEvent('focus'));
        await flush();
        expect(wrap.classList.contains('chip-visible')).toBe(true);
    });

    it('supports permanent mode with an always-visible label', async () => {
        const element = mount({
            icon: 'utility:preview',
            label: 'Preview PDF',
            tooltip: 'Preview the PDF with a record',
            variant: 'brand',
            mode: 'permanent'
        });
        await flush();

        const btn = element.shadowRoot.querySelector('button');
        const icon = element.shadowRoot.querySelector('lightning-icon');
        const label = element.shadowRoot.querySelector('.label');
        expect(btn.classList.contains('permanent')).toBe(true);
        expect(btn.classList.contains('variant-brand')).toBe(true);
        expect(icon.classList.contains('icon-inverse')).toBe(true);
        expect(icon.variant).toBe('inverse');
        expect(label).not.toBeNull();
        expect(label.textContent).toBe('Preview PDF');
    });

    it('sets inverse icon styling class for brand and active variants', async () => {
        const element = mount({
            icon: 'utility:page',
            label: 'Page',
            variant: 'brand'
        });
        await flush();

        let btn = element.shadowRoot.querySelector('button');
        let icon = element.shadowRoot.querySelector('lightning-icon');
        expect(btn.classList.contains('variant-brand')).toBe(true);
        expect(icon.classList.contains('icon-inverse')).toBe(true);
        expect(icon.variant).toBe('inverse');

        element.variant = 'active';
        await flush();
        btn = element.shadowRoot.querySelector('button');
        icon = element.shadowRoot.querySelector('lightning-icon');
        expect(btn.classList.contains('variant-brand')).toBe(true);
        expect(icon.classList.contains('icon-inverse')).toBe(true);
        expect(icon.variant).toBe('inverse');

        element.variant = 'border';
        await flush();
        btn = element.shadowRoot.querySelector('button');
        icon = element.shadowRoot.querySelector('lightning-icon');
        expect(btn.classList.contains('variant-brand')).toBe(false);
        expect(icon.classList.contains('icon-inverse')).toBe(false);
    });

    it('draws icons Salesforce does not have (dxc:<name>) with c-dxc-icon and uses lightning-icon for the rest', async () => {
        const drawn = createElement('c-dxc-icon-button', { is: DxcIconButton });
        drawn.icon = 'dxc:translate';
        drawn.label = 'Translations';
        document.body.appendChild(drawn);
        expect(drawn.shadowRoot.querySelector('c-dxc-icon')).not.toBeNull();
        expect(drawn.shadowRoot.querySelector('lightning-icon')).toBeNull();

        const builtIn = createElement('c-dxc-icon-button', { is: DxcIconButton });
        builtIn.icon = 'utility:settings';
        document.body.appendChild(builtIn);
        expect(builtIn.shadowRoot.querySelector('lightning-icon')).not.toBeNull();
        expect(builtIn.shadowRoot.querySelector('c-dxc-icon')).toBeNull();
    });

    describe('press that starts elsewhere and ends on the button', () => {
        const fire = (target, type, x = 10, y = 10) => target.dispatchEvent(new MouseEvent(type, { bubbles: true, composed: true, clientX: x, clientY: y }));

        it('runs the action when the click was lost to a common ancestor', async () => {
            jest.useFakeTimers();
            const whenClick = jest.fn();
            const element = mount({ icon: 'utility:settings', label: 'Properties', whenClick });
            await flush();
            fire(document.body, 'mousedown');
            fire(element, 'mouseup');
            jest.runAllTimers();
            expect(whenClick).toHaveBeenCalledTimes(1);
            jest.useRealTimers();
        });

        it('does not run twice when the click does arrive', async () => {
            jest.useFakeTimers();
            const whenClick = jest.fn();
            const element = mount({ icon: 'utility:settings', label: 'Properties', whenClick });
            await flush();
            const btn = element.shadowRoot.querySelector('button');
            fire(btn, 'mousedown');
            fire(btn, 'mouseup');
            btn.click();
            jest.runAllTimers();
            expect(whenClick).toHaveBeenCalledTimes(1);
            jest.useRealTimers();
        });

        it('ignores a slow drag released over the button', async () => {
            jest.useFakeTimers();
            const whenClick = jest.fn();
            const element = mount({ icon: 'utility:settings', label: 'Properties', whenClick });
            await flush();
            fire(document.body, 'mousedown', 100, 100);
            fire(element, 'mouseup', 10, 10);
            jest.runAllTimers();
            expect(whenClick).not.toHaveBeenCalled();
            jest.useRealTimers();
        });
    });});
