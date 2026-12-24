// Places a popup menu next to an anchor so the whole menu stays inside the viewport.
// Used with position: fixed so no overflow container can clip it.
const MARGIN = 8;

/**
 * @param {{top:number,bottom:number,left:number,right:number}} anchor anchor rect
 * @param {number} menuW menu width
 * @param {number} menuH menu height
 * @param {number} viewW viewport width
 * @param {number} viewH viewport height
 * @param {'below'|'right'} mode below = under the anchor, centred; right = beside the anchor
 * @returns {{top:number,left:number,maxHeight:number}}
 */
export function placeMenu(anchor, menuW, menuH, viewW, viewH, mode = 'below') {
    let top;
    let left;
    if (mode === 'right') {
        top = anchor.top;
        left = anchor.right + 2;
        if (left + menuW > viewW - MARGIN) {
            left = anchor.left - menuW - 2;
        }
    } else {
        top = anchor.bottom + 2;
        left = (anchor.left + anchor.right) / 2 - menuW / 2;
        const spaceBelow = viewH - MARGIN - top;
        const spaceAbove = anchor.top - 2 - MARGIN;
        if (menuH > spaceBelow && spaceAbove > spaceBelow) {
            top = anchor.top - 2 - menuH;
        }
    }
    // clamp inside the viewport
    top = Math.min(top, viewH - MARGIN - menuH);
    top = Math.max(top, MARGIN);
    left = Math.min(left, viewW - MARGIN - menuW);
    left = Math.max(left, MARGIN);
    return { top, left, maxHeight: Math.max(viewH - 2 * MARGIN, 80) };
}
