import { LightningElement, api, track } from 'lwc';

export default class DxSearchCategory extends LightningElement {

    _options;
    @api label;
    @api minChar = 1;
    @track values = [];
    @track optionData = [];
    @track searchString;
    @track message;
    @track showDropdown = false;
    @api searchtext;
    @api hasMultiSelect = false;
    @api disabled;
    defaultOption;
    @track selectedOption;
    mapOfValueLabel;

    @api
    get options() {
        return this._options;
    }

    set options(value) {
        this._options = value;
        this.rebuildOptionData();
    }

    rebuildOptionData() {
        this.mapOfValueLabel = new Map();
        const optionData = this._options ? JSON.parse(JSON.stringify(this._options)) : null;
        if (optionData != null && optionData.length > 0) {
            let foundSelected = null;
            for (let i = 0; i < optionData.length; i++) {
                if (optionData[i].selected) {
                    foundSelected = optionData[i];
                }
                if (optionData[i].isDefault) {
                    this.defaultOption = optionData[i];
                }
                this.mapOfValueLabel.set(optionData[i].value, optionData[i].label);
            }
            if (foundSelected) {
                this.selectedOption = foundSelected;
            }
            if (this.hasMultiSelect === true) {
                this.searchString = '1 Option(s) Selected';
            }
        }
        this.optionData = optionData || [];
    }

    connectedCallback() {
        this.showDropdown = false;
        this.hasMultiSelect = this.hasMultiSelect === "false" ? false : this.hasMultiSelect === "true" ? true : Boolean(this.hasMultiSelect);
        this.rebuildOptionData();
    }

    filterOptions(event) {
        this.searchString = event && event.target ? (event.target.value || '') : '';
        const query = this.searchString.toLowerCase().trim();
        this.message = '';
        if (!Array.isArray(this.optionData)) {
            this.optionData = [];
        }
        if (query.length === 0) {
            this.optionData.forEach(opt => { opt.isVisible = true; });
            this.showDropdown = this.optionData.length > 0;
            return;
        }
        if (query.length >= Number(this.minChar || 1)) {
            let noneVisible = true;
            for (let i = 0; i < this.optionData.length; i++) {
                const label = String(this.optionData[i].label || '').toLowerCase();
                const value = String(this.optionData[i].value || '').toLowerCase();
                if (label.includes(query) || value.includes(query)) {
                    this.optionData[i].isVisible = true;
                    noneVisible = false;
                } else {
                    this.optionData[i].isVisible = false;
                }
            }
            if (noneVisible) {
                this.message = "No results found for '" + this.searchString.trim() + "'";
            }
        }
        this.showDropdown = true;
    }

    selectItem(event) {
        var selectedVal = event.currentTarget.dataset.id;
        if (selectedVal && this.hasMultiSelect === true) {
            var count = 0;
            var options = JSON.parse(JSON.stringify(this.optionData));
            if (selectedVal === this.mapOfValueLabel.get('All')) {
                for (var i = 0; i < this.optionData.length; i++) {
                    if (options[i].value == this.mapOfValueLabel.get('All')) {
                        options[i].selected = true;
                        count++;
                    } else {
                        options[i].selected = false;
                    }
                }
            } else {
                for (var i = 0; i < options.length; i++) {
                    if (options[i].value === this.mapOfValueLabel.get('All')) {
                        options[i].selected = false;
                    }
                    if (options[i].value === selectedVal) {
                        options[i].selected = options[i].selected ? false : true;
                    }
                    if (options[i].selected) {
                        count++;
                    }
                }
            }
            this.optionData = options;
            this.onselectfireEvent();
            this.searchString = count + ' Option(s) Selected';
            event.preventDefault();
        }else{
            var options = JSON.parse(JSON.stringify(this.optionData));
            for (var i = 0; i < options.length; i++) {
                if (options[i].value === selectedVal) {
                    options[i].selected = options[i].selected ? false : true;
                    if(options[i].selected === true){
                        this.selectedOption = options[i];
                    }else{
                        this.selectedOption = null;
                    }
                }else{
                    options[i].selected = false;
                }
            }
            this.optionData = options;
            this.showDropdown = false;
            this.onselectfireEvent();
        }
    }

    showOptions() {
        if (this.optionData) {
            this.message = '';
            this.searchString = '';
            var options = JSON.parse(JSON.stringify(this.optionData));
            for (var i = 0; i < options.length; i++) {
                options[i].isVisible = true;
            }
            if (options.length > 0) {
                this.showDropdown = true;
            }
            this.optionData = options;
        }
    }

    removePill(event) {
        var value = event.currentTarget.name;
        var count = 0;
        var options = JSON.parse(JSON.stringify(this.optionData));
        for (var i = 0; i < options.length; i++) {
            if (options[i].value === value) {
                options[i].selected = false;
            }
            if (options[i].selected) {
                count++;
            }
        }
        this.optionData = options;
        this.onselectfireEvent();
        this.searchString = count + ' Option(s) Selected';
    }

    blurEvent() {
        var count = 0;
        for (var i = 0; i < this.optionData.length; i++) {
            if (this.optionData[i].selected) {
                count++;
            }
        }
        this.searchString = count + ' Option(s) Selected';
        this.showDropdown = false;
    }

    onselectfireEvent() {
        let eventData = {};
        this.values = [];
        for (var i = 0; i < this.optionData.length; i++) {
            if (this.optionData[i].selected)
                if(this.optionData[i].value){
                    this.values.push(this.optionData[i].value);
                }
        }
        eventData["values"] = this.values;
        eventData["label"] = this.label; 
        const selectedEvent = new CustomEvent("selectedcategoryvalues", {
            detail: eventData
        });
        this.dispatchEvent(selectedEvent);
        console.log('Event-->' + this.values);
    }
    clearSelectedItem(){
        for (var i = 0; i < this.optionData.length; i++) {
            this.optionData[i].selected = false;
        }
        this.onselectfireEvent();
        this.selectedOption=null;
    }

    @api 
    setupOptions(options){ 
        const incoming = Array.isArray(options) ? JSON.parse(JSON.stringify(options)) : [];
        const selectedByValue = new Map();
        incoming.forEach(obj => {
            if (obj && obj.value !== undefined) {
                selectedByValue.set(obj.value, obj);
            }
        });
        if (!Array.isArray(this.optionData) || this.optionData.length === 0) {
            this._options = incoming;
            this.rebuildOptionData();
            return;
        }
        let foundSelected = null;
        const seenValues = new Set();
        const updated = this.optionData.map(existing => {
            seenValues.add(existing.value);
            const match = selectedByValue.get(existing.value);
            const selected = Boolean(match && match.selected);
            const nextItem = {
                ...existing,
                label: (match && match.label && match.label !== existing.value) ? match.label : existing.label,
                selected
            };
            if (selected) {
                foundSelected = nextItem;
            }
            return nextItem;
        });
        incoming.forEach(obj => {
            if (obj && obj.value !== undefined && !seenValues.has(obj.value)) {
                updated.push(obj);
                if (obj.selected) {
                    foundSelected = obj;
                }
            }
        });
        this.optionData = updated;
        this.selectedOption = foundSelected;
    }
}