import { api } from 'lwc';
import LightningModal from 'lightning/modal';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import getContentVersions from '@salesforce/apex/FooterClass.getContentVersions';
import getSearchedContentVersions from '@salesforce/apex/FooterClass.getSearchedContentVersions';

const DOWNLOAD_PATH = '/sfc/servlet.shepherd/version/download/';

export default class DxcTableImage extends LightningModal {
    @api whenInsert;

    images = [];
    searchValue = '';
    selectedImageId = '';
    width = '200';
    height = '200';
    loading = true;
    errorMessage = '';
    heightTyped = false;
    shapes = {}; // height divided by width of every picture shown, by id

    connectedCallback() {
        getContentVersions()
            .then(result => {
                this.images = (result || []).map(image => this.toImage(image));
            })
            .catch(() => {
                this.errorMessage = 'Unable to load files. Please try again.';
            })
            .finally(() => {
                this.loading = false;
            });
    }

    toImage(image) {
        return {
            id: image.Id,
            title: image.Title,
            url: `${DOWNLOAD_PATH}${image.Id}`
        };
    }

    get hasImages() {
        return this.images.length > 0;
    }

    get imageOptions() {
        return this.images.map(image => ({ ...image, selected: image.id === this.selectedImageId }));
    }

    get insertDisabled() {
        return !this.selectedImageId || !/^\d+$/.test(this.width) || !/^\d+$/.test(this.height) ||
            Number(this.width) < 1 || Number(this.height) < 1;
    }

    handleSearch(event) {
        const searchValue = event.currentTarget.value || '';
        if (searchValue === this.searchValue) {
            return;
        }
        this.searchValue = searchValue;
        if (!searchValue) {
            this.loading = true;
            getContentVersions()
                .then(result => {
                    this.images = (result || []).map(image => this.toImage(image));
                    this.errorMessage = '';
                })
                .catch(() => {
                    this.errorMessage = 'Unable to load files. Please try again.';
                })
                .finally(() => {
                    this.loading = false;
                });
            return;
        }
        this.loading = true;
        getSearchedContentVersions({ searchlabel: searchValue })
            .then(result => {
                this.images = (result || []).map(image => this.toImage(image));
                this.errorMessage = '';
            })
            .catch(() => {
                this.errorMessage = 'Unable to search files. Please try again.';
            })
            .finally(() => {
                this.loading = false;
            });
    }

    handleImageSelect(event) {
        const selectedImageId = event.currentTarget.dataset.imageId;
        if (selectedImageId !== this.selectedImageId) {
            this.selectedImageId = selectedImageId;
            this.keepShape();
        }
    }

    handleSizeChange(event) {
        const field = event.currentTarget.dataset.dimension;
        const value = event.currentTarget.value;
        if (field === 'width' && value !== this.width) {
            this.width = value;
            this.keepShape();
        } else if (field === 'height' && value !== this.height) {
            this.height = value;
            this.heightTyped = true;
        }
    }

    handleImageLoad(event) {
        const { naturalWidth, naturalHeight } = event.currentTarget;
        if (naturalWidth > 0 && naturalHeight > 0) {
            this.shapes[event.currentTarget.dataset.imageId] = naturalHeight / naturalWidth;
        }
    }

    // until a height is typed it follows the width, so the picture is not stretched
    keepShape() {
        const shape = this.shapes[this.selectedImageId];
        if (shape && !this.heightTyped && Number(this.width) > 0) {
            this.height = String(Math.max(1, Math.round(Number(this.width) * shape)));
        }
    }

    handleInsert() {
        if (this.insertDisabled) {
            return;
        }
        if (this.whenInsert) {
            this.whenInsert({
                id: this.selectedImageId,
                width: Number(this.width),
                height: Number(this.height)
            });
        }
        this.close();
    }

    handleClose() {
        this.close();
    }

    handleLoadError() {
        this.dispatchEvent(new ShowToastEvent({
            title: 'Image unavailable',
            message: 'The selected file could not be previewed.',
            variant: 'warning'
        }));
    }
}
