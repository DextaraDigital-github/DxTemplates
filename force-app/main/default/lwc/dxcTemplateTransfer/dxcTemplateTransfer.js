// Export and import of templates, shared by the Templates drawer and the Templates list window.
import getRelatedToChoices from '@salesforce/apex/DxcCanvasController.getRelatedToChoices';
import exportData from '@salesforce/apex/TemplateMigration.exportData';
import importData from '@salesforce/apex/TemplateMigration.importData';
import markTemplate from '@salesforce/apex/DxBuilderController.markTemplate';

// Exports the chosen templates and hands the browser a JSON file to save.
export async function exportTemplates(templateIds) {
    const result = await exportData({ templateIds });
    const formatted = JSON.stringify(JSON.parse(result), null, 2);
    const link = document.createElement('a');
    const url = URL.createObjectURL(new Blob([formatted], { type: 'application/json' }));
    link.href = url;
    const today = new Date();
    link.download = `ExportedTemplates_${today.getDate()}_${today.getMonth() + 1}_${today.getFullYear()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

// Checks and imports the text of an export file. Resolves with what was created; rejects with an Error whose message can be shown as it is.
export async function importTemplates(fileContent) {
    let parsed;
    try {
        parsed = JSON.parse(fileContent);
    } catch (e) {
        throw new Error('Data is not in JSON format. Please try again');
    }
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.Templates)) {
        throw new Error('Data is not in JSON format or does not contain Templates. Please check the data and try again');
    }
    const choices = await getRelatedToChoices();
    const allowedTypes = new Set(choices.map(option => option.value));
    const invalidType = parsed.Templates.find(template => !allowedTypes.has(template.DxCPQ__Related_To_Type__c));
    if (invalidType) {
        throw new Error(`${invalidType.Name} has the "Related to Type" value - ${invalidType.DxCPQ__Related_To_Type__c}. Please check if the value has been added in the picklist options.`);
    }
    const result = await importData({ fileContent: JSON.stringify(parsed) });
    for (const created of (result.templates || [])) {
        if (created && created.id) {
            await markTemplate({ templateId: created.id }).catch(() => {}); // eslint-disable-line no-await-in-loop
        }
    }
    const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
    return {
        summaryLines: [
            ...result.templates.map(created => `${created.name} (version ${created.version})`),
            [plural(result.sections, 'section'), plural(result.rules, 'rule'), plural(result.conditions, 'condition'), plural(result.clauses, 'clause'),
                plural(result.translations, 'translation'), plural(result.files, 'file')].join(', ')
        ],
        warnings: result.warnings || [],
        imported: result.templates[0] || undefined
    };
}

// Reads the text of a file the user chose.
export function readFileText(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('The file could not be read. Please try again.'));
        reader.readAsText(file);
    });
}
