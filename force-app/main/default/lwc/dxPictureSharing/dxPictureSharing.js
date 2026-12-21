// The picture review step of template activation, used by both designers.
import getPictures from '@salesforce/apex/DxPictureSharingController.getPictures';
import activate from '@salesforce/apex/DxPictureSharingController.activate';
import DxPictureSharingModal from 'c/dxPictureSharingModal';

// Returns { review: false } when there is nothing to review (activate as usual), { cancelled: true },
// or { review: true, choices, skipped, unreachable } to hand to activateReviewed.
export async function askPictureSharing(templateId, templateName) {
    const pictures = (await getPictures({ templateId })) || [];
    if (!pictures.some(picture => !picture.canShare || picture.access !== 'ALL')) {
        return { review: false };
    }
    const answer = await DxPictureSharingModal.open({
        size: 'large',
        label: 'Activate template',
        templateId,
        templateName,
        pictures
    });
    if (!answer) {
        return { cancelled: true };
    }
    return {
        review: true,
        choices: answer.choices,
        skipped: answer.skipped,
        unreachable: pictures.filter(picture => !picture.canShare).length
    };
}

export function activateReviewed(templateId, parentId, choices) {
    return activate({ templateId, parentId, choicesJson: JSON.stringify(choices || []) });
}

// What to tell the user after a reviewed activation: undefined when every picture is as chosen.
export function sharingWarning(review, result) {
    if (review.skipped) {
        return 'Picture access was not changed. Some users may see empty spaces.';
    }
    const problems = ((result && result.failed) || []).map(failed => `${failed.name} (${failed.message})`);
    if (review.unreachable) {
        problems.push(`${review.unreachable} picture(s) you cannot open`);
    }
    return problems.length ? `These pictures were not shared, so some users may see empty spaces: ${problems.join('; ')}` : undefined;
}
