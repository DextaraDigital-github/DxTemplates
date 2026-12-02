import { createElement } from 'lwc';
import DxcNumberStepper from 'c/dxcNumberStepper';

const flush = () => Promise.resolve().then(() => Promise.resolve());

const mount = (props = {}) => {
    const element = createElement('c-dxc-number-stepper', { is: DxcNumberStepper });
    Object.assign(element, props);
    document.body.appendChild(element);
    return element;
};

describe('c-dxc-number-stepper', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.useRealTimers();
        jest.clearAllMocks();
    });

    it('renders label, value, and minus/plus lightning-button-icon controls', async () => {
        const element = mount({
            label: 'Width (mm)',
            value: 50,
            min: 5,
            max: 400
        });
        await flush();

        const label = element.shadowRoot.querySelector('label');
        const input = element.shadowRoot.querySelector('input');
        const dec = element.shadowRoot.querySelector('lightning-button-icon.stepper-dec');
        const inc = element.shadowRoot.querySelector('lightning-button-icon.stepper-inc');

        expect(label.textContent).toBe('Width (mm)');
        expect(input.value).toBe('50');
        expect(dec.iconName).toBe('utility:dash');
        expect(dec.size).toBe('xx-small');
        expect(dec.title).toBe('Decrease');
        expect(dec.alternativeText).toBe('Decrease');
        expect(inc.iconName).toBe('utility:add');
        expect(inc.size).toBe('xx-small');
        expect(inc.title).toBe('Increase');
        expect(inc.alternativeText).toBe('Increase');
    });

    it('clicks minus and plus to change value by step and passes whenChange payload', async () => {
        const whenChange = jest.fn();
        const element = mount({
            label: 'Width (mm)',
            value: 50,
            min: 5,
            max: 400,
            step: 2,
            whenChange
        });
        await flush();

        const dec = element.shadowRoot.querySelector('lightning-button-icon.stepper-dec');
        const inc = element.shadowRoot.querySelector('lightning-button-icon.stepper-inc');

        inc.click();
        await flush();
        expect(whenChange).toHaveBeenLastCalledWith({ value: 52, source: 'step' });
        expect(element.shadowRoot.querySelector('input').value).toBe('52');

        dec.click();
        await flush();
        expect(whenChange).toHaveBeenLastCalledWith({ value: 50, source: 'step' });
        expect(element.shadowRoot.querySelector('input').value).toBe('50');
    });

    it('repeats on press-and-hold after 400ms every 80ms and stops on release or leave', async () => {
        jest.useFakeTimers();
        const whenChange = jest.fn();
        const element = mount({
            label: 'From left (mm)',
            value: 10,
            min: 0,
            max: 160,
            whenChange
        });
        await flush();

        const inc = element.shadowRoot.querySelector('lightning-button-icon.stepper-inc');
        inc.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
        expect(whenChange).toHaveBeenCalledTimes(1);
        expect(whenChange).toHaveBeenLastCalledWith({ value: 11, source: 'step' });

        // Before 400ms: no repeat yet
        jest.advanceTimersByTime(399);
        expect(whenChange).toHaveBeenCalledTimes(1);

        // At 400ms: starts repeating, then every 80ms
        jest.advanceTimersByTime(1);
        expect(whenChange).toHaveBeenCalledTimes(2);
        expect(whenChange).toHaveBeenLastCalledWith({ value: 12, source: 'step' });

        jest.advanceTimersByTime(160);
        expect(whenChange).toHaveBeenCalledTimes(4);
        expect(whenChange).toHaveBeenLastCalledWith({ value: 14, source: 'step' });

        // Release stops repeating
        window.dispatchEvent(new MouseEvent('mouseup'));
        jest.advanceTimersByTime(500);
        expect(whenChange).toHaveBeenCalledTimes(4);

        // Also stops on mouseleave
        const dec = element.shadowRoot.querySelector('lightning-button-icon.stepper-dec');
        dec.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
        expect(whenChange).toHaveBeenCalledTimes(5);
        expect(whenChange).toHaveBeenLastCalledWith({ value: 13, source: 'step' });
        jest.advanceTimersByTime(400);
        expect(whenChange).toHaveBeenCalledTimes(6);
        dec.dispatchEvent(new MouseEvent('mouseleave'));
        jest.advanceTimersByTime(300);
        expect(whenChange).toHaveBeenCalledTimes(6);
    });

    it('multiplies step by 10 when Shift is held', async () => {
        const whenChange = jest.fn();
        const element = mount({
            label: 'Width (mm)',
            value: 50,
            min: 5,
            max: 400,
            whenChange
        });
        await flush();

        const inc = element.shadowRoot.querySelector('lightning-button-icon.stepper-inc');
        inc.dispatchEvent(new MouseEvent('click', { shiftKey: true, bubbles: true }));
        await flush();
        expect(whenChange).toHaveBeenLastCalledWith({ value: 60, source: 'step' });

        const dec = element.shadowRoot.querySelector('lightning-button-icon.stepper-dec');
        dec.dispatchEvent(new MouseEvent('click', { shiftKey: true, bubbles: true }));
        await flush();
        expect(whenChange).toHaveBeenLastCalledWith({ value: 50, source: 'step' });
    });

    it('supports ArrowUp and ArrowDown keys inside the input', async () => {
        const whenChange = jest.fn();
        const element = mount({
            label: 'Width (mm)',
            value: 50,
            min: 5,
            max: 400,
            whenChange
        });
        await flush();

        const input = element.shadowRoot.querySelector('input');
        const up = new KeyboardEvent('keydown', { key: 'ArrowUp', cancelable: true });
        input.dispatchEvent(up);
        await flush();
        expect(up.defaultPrevented).toBe(true);
        expect(whenChange).toHaveBeenLastCalledWith({ value: 51, source: 'step' });

        const downShift = new KeyboardEvent('keydown', { key: 'ArrowDown', shiftKey: true, cancelable: true });
        input.dispatchEvent(downShift);
        await flush();
        expect(downShift.defaultPrevented).toBe(true);
        expect(whenChange).toHaveBeenLastCalledWith({ value: 41, source: 'step' });
    });

    it('disables buttons at min and max limits and when component is disabled', async () => {
        const whenChange = jest.fn();
        const element = mount({
            label: 'Width (mm)',
            value: 5,
            min: 5,
            max: 400,
            whenChange
        });
        await flush();

        const dec = element.shadowRoot.querySelector('lightning-button-icon.stepper-dec');
        const inc = element.shadowRoot.querySelector('lightning-button-icon.stepper-inc');
        expect(dec.disabled).toBe(true);
        expect(inc.disabled).toBe(false);

        element.value = 400;
        await flush();
        expect(dec.disabled).toBe(false);
        expect(inc.disabled).toBe(true);

        element.value = 50;
        element.disabled = true;
        await flush();
        expect(element.shadowRoot.querySelector('input').disabled).toBe(true);
        expect(dec.disabled).toBe(true);
        expect(inc.disabled).toBe(true);

        inc.click();
        expect(whenChange).not.toHaveBeenCalled();
    });

    it('allows typing incomplete values without clamping until blur', async () => {
        const whenChange = jest.fn();
        const element = mount({
            label: 'Width (mm)',
            value: 50,
            min: 5,
            max: 400,
            whenChange
        });
        await flush();

        const input = element.shadowRoot.querySelector('input');
        input.value = '2';
        input.dispatchEvent(new CustomEvent('input'));
        await flush();

        expect(input.value).toBe('2');
        expect(whenChange).toHaveBeenLastCalledWith({ value: '2', source: 'input' });

        input.dispatchEvent(new CustomEvent('blur'));
        await flush();
        expect(input.value).toBe('5');
        expect(whenChange).toHaveBeenLastCalledWith({ value: 5, source: 'blur' });
    });

    it('displays autoLabel when empty, keeps empty on blur, and steps from autoValue', async () => {
        const whenChange = jest.fn();
        const element = mount({
            label: 'Height (mm)',
            value: '',
            min: 5,
            max: 400,
            autoLabel: 'auto',
            autoValue: 25,
            whenChange
        });
        await flush();

        const input = element.shadowRoot.querySelector('input');
        expect(input.value).toBe('');
        expect(input.placeholder).toBe('auto');

        // Plus on empty Height starts from current automatic height (25 -> 26)
        element.shadowRoot.querySelector('lightning-button-icon.stepper-inc').click();
        await flush();
        expect(whenChange).toHaveBeenLastCalledWith({ value: 26, source: 'step' });

        // Clearing back to empty and blurring keeps it empty (auto)
        input.value = '';
        input.dispatchEvent(new CustomEvent('input'));
        await flush();
        input.dispatchEvent(new CustomEvent('blur'));
        await flush();
        expect(input.value).toBe('');
        expect(whenChange).toHaveBeenLastCalledWith({ value: '', source: 'blur' });
    });
});
