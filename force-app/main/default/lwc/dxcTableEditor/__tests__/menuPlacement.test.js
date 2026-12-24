import { placeMenu } from '../menuPlacement';

describe('placeMenu', () => {
    const view = { w: 1000, h: 700 };

    it('opens below the anchor when there is room', () => {
        const spot = placeMenu({ top: 100, bottom: 120, left: 200, right: 220 }, 170, 300, view.w, view.h);
        expect(spot.top).toBe(122);
        expect(spot.left).toBe(125);
    });

    it('flips above the anchor when the menu would run off the bottom', () => {
        const spot = placeMenu({ top: 600, bottom: 620, left: 200, right: 220 }, 170, 300, view.w, view.h);
        expect(spot.top).toBe(298);
        expect(spot.top + 300).toBeLessThanOrEqual(view.h);
    });

    it('clamps inside the window on both axes', () => {
        const spot = placeMenu({ top: 5, bottom: 25, left: 990, right: 1000 }, 170, 900, view.w, view.h);
        expect(spot.top).toBeGreaterThanOrEqual(8);
        expect(spot.left + 170).toBeLessThanOrEqual(view.w);
        expect(spot.maxHeight).toBeLessThanOrEqual(view.h);
    });

    it('places a row menu beside the grip and flips left at the right edge', () => {
        expect(placeMenu({ top: 50, bottom: 70, left: 10, right: 30 }, 170, 200, view.w, view.h, 'right').left).toBe(32);
        expect(placeMenu({ top: 50, bottom: 70, left: 900, right: 920 }, 170, 200, view.w, view.h, 'right').left).toBe(728);
    });
});
