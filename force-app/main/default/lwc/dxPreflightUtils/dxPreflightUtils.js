// Turns the answer of DxPreflight.check into the short lines the user reads before generating. No LWC code, so it is unit tested.

const SHOWN = 4;

function plural(count, one, many) {
    return `${count} ${count === 1 ? one : many}`;
}

function listOf(names) {
    const unique = Array.from(new Set(names.filter(n => n && String(n).trim())));
    const shown = unique.slice(0, SHOWN).join(', ');
    return unique.length > SHOWN ? `${shown} and ${unique.length - SHOWN} more` : shown;
}

function line(key, kind, text) {
    return { key, kind, text };
}

// result: what DxPreflight.check returned (or nothing when the call failed).
// Returns { enabled, clean, count, headline, lines } ; enabled is false when the admin turned the check off or the call failed.
export function summarize(result) {
    if (!result || result.enabled === false) {
        return { enabled: false, clean: false, count: 0, headline: '', lines: [] };
    }
    const errors = result.errors || [];
    const blanks = result.blankFields || [];
    const hidden = result.hiddenSections || [];
    const lists = result.emptyLists || [];
    const words = result.missingTranslations || [];
    const images = result.missingImages || [];
    const warnings = result.warnings || [];
    const lines = [];
    errors.forEach((text, i) => lines.push(line('e' + i, 'error', text)));
    if (blanks.length) {
        lines.push(line('blank', 'warn', `${plural(blanks.length, 'empty value', 'empty values')}: ${listOf(blanks.map(b => b.token))}`));
    }
    if (hidden.length) {
        lines.push(line('hidden', 'warn', `${plural(hidden.length, 'section', 'sections')} skipped by ${hidden.length === 1 ? 'its rule' : 'their rules'}: ${listOf(hidden.map(h => h.name))}`));
    }
    if (lists.length) {
        lines.push(line('lists', 'warn', `${plural(lists.length, 'list', 'lists')} with no rows: ${listOf(lists.map(l => l.sectionName))}`));
    }
    if (words.length) {
        lines.push(line('words', 'warn', `${plural(words.length, 'word', 'words')} without a translation: ${listOf(words)}`));
    }
    if (images.length) {
        lines.push(line('images', 'warn', `${plural(images.length, 'picture', 'pictures')} could not be found: ${listOf(images.map(i => i.sectionName))}`));
    }
    warnings.forEach((text, i) => lines.push(line('w' + i, 'warn', text)));

    const parts = [];
    if (errors.length) {
        parts.push('the check could not finish');
    }
    if (blanks.length) {
        parts.push(plural(blanks.length, 'empty value', 'empty values'));
    }
    if (hidden.length) {
        parts.push(plural(hidden.length, 'section skipped', 'sections skipped'));
    }
    if (lists.length) {
        parts.push(plural(lists.length, 'empty list', 'empty lists'));
    }
    if (words.length) {
        parts.push(plural(words.length, 'missing word', 'missing words'));
    }
    if (images.length) {
        parts.push(plural(images.length, 'missing picture', 'missing pictures'));
    }
    if (warnings.length) {
        parts.push(plural(warnings.length, 'warning', 'warnings'));
    }
    const headline = parts.join(', ');
    return { enabled: true, clean: lines.length === 0, count: lines.length, headline: headline.charAt(0).toUpperCase() + headline.slice(1), lines };
}
