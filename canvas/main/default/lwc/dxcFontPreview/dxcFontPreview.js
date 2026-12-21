import { api, LightningElement } from 'lwc';
import { descriptorsOf, familyFor, loadFace, removeFace } from './fontLoader';

const SAMPLE = 'AaBbCc 0123 &@%€?!';
const FACE_ORDER = ['Regular', 'Bold', 'Italic', 'Bold Italic'];

const rank = face => {
    const index = FACE_ORDER.indexOf(face);
    return index < 0 ? FACE_ORDER.length : index;
};

const styleOf = (family, face) => {
    const { weight, style } = descriptorsOf(face);
    return `font-family: '${family}'; font-weight: ${weight}; font-style: ${style};`;
};

// The family name and a sample, written in the font itself. Nothing is downloaded until the preview is on screen.
export default class DxcFontPreview extends LightningElement {
    @api familyName;

    // [{ face, url }], [{ face, fontId }] or [{ face, buffer }]; pass the same array again to keep what is loaded
    @api
    get faces() {
        return this._faces;
    }
    set faces(value) {
        if (value === this._faces) {
            return;
        }
        this._faces = value;
        this.reset();
        if (this._visible) {
            this.load();
        }
    }

    _faces = [];
    _visible = false;
    _observer;
    _generation = 0;
    _ownFonts = [];

    family;
    primary;
    failed = false;
    loadedFaces = [];
    failedFaces = [];

    renderedCallback() {
        if (this._visible || this._observer) {
            return;
        }
        // eslint-disable-next-line no-undef
        if (typeof IntersectionObserver !== 'function') {
            this.show();
            return;
        }
        // eslint-disable-next-line no-undef
        this._observer = new IntersectionObserver(
            entries => {
                if (entries.some(entry => entry.isIntersecting)) {
                    this.show();
                }
            },
            { rootMargin: '100px' }
        );
        this._observer.observe(this.template.querySelector('.preview'));
    }

    disconnectedCallback() {
        this.stopObserving();
        this.reset();
        this._visible = false;
    }

    show() {
        this.stopObserving();
        this._visible = true;
        this.load();
    }

    stopObserving() {
        if (this._observer) {
            this._observer.disconnect();
            this._observer = undefined;
        }
    }

    reset() {
        this._generation += 1;
        // fonts of a chosen file belong to this preview only; library fonts stay for the next visit
        this._ownFonts.forEach(removeFace);
        this._ownFonts = [];
        this.family = undefined;
        this.primary = undefined;
        this.failed = false;
        this.loadedFaces = [];
        this.failedFaces = [];
    }

    async load() {
        const generation = this._generation;
        const faces = [...(this._faces || [])].sort((a, b) => rank(a.face) - rank(b.face));
        if (!faces.length) {
            this.failed = true;
            return;
        }
        const family = familyFor(this.familyName, faces);
        const loadOne = async item => {
            const font = await loadFace(family, item);
            if (item.buffer) {
                if (generation !== this._generation) {
                    removeFace(font);
                    return;
                }
                this._ownFonts.push(font);
            }
        };

        // the first face writes the name and the sample; the others follow
        try {
            await loadOne(faces[0]);
        } catch (err) {
            if (generation === this._generation) {
                this.failed = true;
            }
            return;
        }
        if (generation !== this._generation) {
            return;
        }
        this.family = family;
        this.primary = faces[0].face;

        for (const item of faces.slice(1)) {
            let ok = true;
            try {
                // eslint-disable-next-line no-await-in-loop
                await loadOne(item);
            } catch (err) {
                ok = false;
            }
            if (generation !== this._generation) {
                return;
            }
            if (ok) {
                this.loadedFaces = [...this.loadedFaces, item.face];
            } else {
                this.failedFaces = [...this.failedFaces, item.face];
            }
        }
    }

    get ready() {
        return Boolean(this.family);
    }

    get loading() {
        return !this.family && !this.failed;
    }

    get sample() {
        return SAMPLE;
    }

    get primaryStyle() {
        return this.ready ? styleOf(this.family, this.primary) : '';
    }

    get styledSamples() {
        return [...this.loadedFaces]
            .sort((a, b) => rank(a) - rank(b))
            .map(face => ({ face, style: styleOf(this.family, face) }));
    }

    get failedLabel() {
        return this.failedFaces.length ? `Preview not available: ${this.failedFaces.join(', ')}` : '';
    }
}
