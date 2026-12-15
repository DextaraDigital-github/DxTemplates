import { LightningElement, api, track } from 'lwc';
import getsectionData from '@salesforce/apex/DisplayRelatedObjects.getsectionData';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { logError } from 'c/dxError';

function isFormattedCurrencyText(value) {
    return typeof value === 'string' && value.trim() !== '' && Number.isNaN(Number(value));
}

export default class DisplayRelatedObjectsData extends LightningElement {

    @api parentrecordid;
    @api templatesectionid;
    @api index;
    @track showSpinner = true;
    recordDataFontFamily = 'Sans-Serif';

    showtablecontent = false;
    failed = false; // the list could not be generated: a note takes its place in the document
    tableheaders = [];
    tablerows = [];
    tablefooter = [];
    subfooter = [];
    subtotalVal = [];
    subtotalText = [];
    grandTotalVals = [];
    subtotalLabel = [];
    chartList = [];
    grandTotal;
    showslno = false;
    slno = 1;
    selGraphvalue;
    className = 'tableMainClass';
    monthLstHalf = ["","Jan", "Feb", "Mar", "Apr", "May", "June","July", "Aug", "Sept", "Oct", "Nov", "Dec"];
    monthLstFull = ["","January", "February", "March", "April", "May", "June","July", "August", "September", "October", "November", "December"];
    currencySymbols = {"INR":"","USD":""};
    currencyLabel;
    currencyIndexCounter = [];

     // Chart Params
    chartLabel = 'Quote Chart';
    chartClass = 'page-break';
    chartStyle = '';
    dateFormatStr = '';
    timeFormatStr = '';
    numberFormat;
    currencyFormat;
    displayChart = false;
    HeadStyle = "border: 1px solid black; text-align: center";
    styleRowNum = 1;
    barChartColor;
   

    /**
     * In ConnectedCallback function, 
     */
    connectedCallback() {
        getsectionData({ recordid: this.parentrecordid, templatesectionid: this.templatesectionid })
            .then(result => {
                if (result) {
                    var parsedjson = JSON.parse(result);
                    this.showslno = parsedjson.showSlNo;
                    this.dateFormatStr = parsedjson.dateFormat;
                    this.timeFormatStr = parsedjson.timeFormat;
                    this.numberFormat = Number(parsedjson.numberFormat);
                    this.currencyFormat = Number(parsedjson.currencyFormat);
                    this.selGraphvalue = parsedjson.selGraphvalue;
                    this.chartLabel = parsedjson.chartLabel;
                    this.displayChart = parsedjson.displayChart;
                    this.barChartColor = parsedjson.barChartColor;
                    this.currencyLabel = "USD";
                    this.recordDataFontFamily = parsedjson.catFontFam;
                    // The chart text follows the font of the table header (the PDF engine prints Times otherwise).
                    this.chartStyle = 'font-family: ' + parsedjson.headFontFam + ';';
                    
                    parsedjson.headers.forEach((element) => {
                        this.tableheaders.push(element);
                    });
                    if (this.showslno) {
                        this.tableheaders.unshift('Sl No');
                    }
                    this.HeadStyle = 'width:10px; border: 1px solid black ; background-color:' + parsedjson.headBgClr + ' ; color:' + parsedjson.headFontClr + '; font-size:' + parsedjson.headFontSize + '; font-family:' + parsedjson.headFontFam + '; text-align: center;';
                    parsedjson.rowWrapperList.forEach((element, index) => {
                        const rowData = new Object();
                        rowData.rownumber = 'row' + index;
                        if (element.type == "Record") {
                            rowData.rowType = 'Record';
                            var records = element.values;
                            if (this.showslno) {
                                records.unshift(this.slno);
                                this.slno = this.slno + 1;
                            }
                            var cellList = [];
                            for (let i in records) {
                                if (this.showslno == true && i % 2 == 0) {
                                    let cellData = this.handleCellCreation(records, i, index);
                                    cellList.push(cellData);
                                } else if (this.showslno == false && (i % 2) != 0) {
                                    let cellData = this.handleCellCreation(records, i, index);
                                    cellList.push(cellData);
                                }
                            }
                            rowData.columns = cellList.map((cell, position) => ({ ...cell, key: rowData.rownumber + '-' + position }));
                            this.tablerows.push(rowData);
                        } else if (element.type == "Category") {
                            rowData.rowType = 'Category';

                            var records = element.values;
                            var cellList = [];
                            const cellData = new Object();
                            this.slno = 1;
                            cellData.colspan = this.tableheaders.length;
                            cellData.value = records[0].toUpperCase();
                            cellData.width = 'auto';
                            cellData.style = 'border: 1px solid black ; background-color:' + parsedjson.catBgClr + ' ; color:' + parsedjson.catFontClr + '; font-size:'+ parsedjson.catFontSize + '; font-family:' + parsedjson.catFontFam + ';';
                            cellList.push(cellData);
                            rowData.columns = cellList.map((cell, position) => ({ ...cell, key: rowData.rownumber + '-' + position }));
                            this.tablerows.push(rowData);
                            this.subtotalLabel.push(cellData.value);
                        } else if (element.type == "Total" || element.type == "SubTotal") {
                            rowData.rowType = 'Totals';
                            var records = element.values;
                            var chartRow = Array.isArray(element.numbers) ? [...element.numbers] : records;
                            this.subtotalVal.push(chartRow);
                            // the same text the table prints for this total (it carries the currency); records is shifted together with chartRow below
                            this.subtotalText.push(records);
                            var cellList = [];
                            var countEmpty = 0;
                            var span = 0;

                            for (let j = 0; j < this.tableheaders.length - 2; j++) {
                                if (records[j] == 'Empty') {
                                    countEmpty = j + 1;
                                }
                                if (records[j + 1] != 'Empty') {
                                    break;
                                }
                            }

                            if (this.showslno) {
                                span = countEmpty;
                                records.unshift('Empty');
                                if (chartRow !== records) {
                                    chartRow.unshift('Empty');
                                }
                            }

                            if (element.type == 'Total') {
                                this.grandTotalVals = chartRow;
                            }
                            var find = true;
                            for (let i = span; i < records.length; i++) {
                                const cellData = new Object();
                                cellData.colspan = 1;
                                if (records[i] == 'Empty') {
                                    if (find) {
                                        if (element.type == 'SubTotal') {
                                            cellData.value = 'Sub Total';
                                            cellData.style = `border: 1px solid black; background-color: #0077b6 ; color: white; border-right-style: none; font-size: 12px; font-family: ${this.recordDataFontFamily}`;
                                        } else {
                                            cellData.value = 'Grand Total';
                                            cellData.style = `border: 1px solid black; background-color:#03045e ; color: white; border-right-style: none; font-size: 12px; font-family: ${this.recordDataFontFamily}`;
                                        }
                                        cellData.colspan = span + 1;
                                        find = false;
                                        cellList.push(cellData);
                                        continue;
                                    }
                                    if (element.type == 'SubTotal') {
                                        cellData.value = '';
                                        cellData.style = 'border: 1px solid black; background-color: #0077b6 ; color: white; border-left-style: none; border-right-style: none;';
                                    } else {
                                        cellData.value = '';
                                        cellData.style = 'border: 1px solid black; background-color:#03045e ; color: white; border-left-style: none; border-right-style: none;';
                                    }
                                }  else {
                                    this.assignTotalCellValue(cellData, records[i], i, rowData.rownumber);
                                    const nowrapStyle = cellData.nowrap ? '; white-space: nowrap;' : '';
                                    if (element.type == 'SubTotal') {
                                        cellData.style = `border: 1px solid black; background-color: #0077b6 ; color: white; font-size: 12px; text-align: center; font-family: ${this.recordDataFontFamily}${nowrapStyle}`;
                                    } else {
                                        cellData.style = `border: 1px solid black; background-color:#03045e ; color: white; font-size: 12px; text-align: center; font-family: ${this.recordDataFontFamily}${nowrapStyle}`;
                                    }
                                }
                                cellList.push(cellData);
                            }
                            rowData.columns = cellList.map((cell, position) => ({ ...cell, key: rowData.rownumber + '-' + position }));
                            this.tablerows.push(rowData);
                        }
                    });
                    this.showSpinner = false;
                    this.showtablecontent = true;

                    if (this.displayChart) {
                        if(!parsedjson.chartNewPage) { this.chartClass = 'no-page-break';}
                        this.handleChart();
                    }

                    if(parsedjson.newPage) {
                        setTimeout(()=> {this.className = 'newPagetableMainClass';});
                    }
                } else if (result === '') {
                    // the server answers with an empty text when it could not build the list (it records the reason)
                    throw new Error('The related list could not be generated');
                } else {
                    this.showSpinner = false; // a list that was never set up
                }
            })
            .catch(error => {
                this.showSpinner = false;
                this.failed = true;
                const reasonText = logError('displayRelatedObjectsData', 'load related list', error,
                    { sectionId: this.templatesectionid, recordId: this.parentrecordid });

                if (error.exceptionType == "System.NullPointerException" && error.message.includes('Cannot read values of null')) {
                    const errEvt = new ShowToastEvent({
                        title: 'Error',
                        message: 'Selected Product Data contains Null Values, PDF preview can\'t be generated. Please contact the System Administrator.',
                        variant: 'error',
                    });
                    this.dispatchEvent(errEvt);
                }
                else {
                    const errEvt = new ShowToastEvent({
                        title: 'Error',
                        message: reasonText + '. A section is missing from the document. Please contact the System Administrator.',
                        variant: 'error',
                    });
                    this.dispatchEvent(errEvt);
                }
            })      
    }


    handleCellCreation(records, i, index) {
        const cellData = new Object();
        cellData.attr = false;

        if ((records[i] + '').includes('servlet.shepherd/version/download/')) {
            cellData.value = records[i];
            cellData.style = 'border: 1px solid black; text-align: center; background-color:transparent;';
            cellData.imgcell = true;
            cellData.width = '100px';
        } else {
            let isFormattedCurrency = false;
            if (records[i] == null) {
                cellData.value = '';
            } else if (records[i - 1] == 'DATETIME') {
                let dateList = records[i].split('T')[0].split('-');
                let timeStr = records[i].split('T')[1].split('.');
                cellData.value = this.handleDateTime(dateList, this.dateFormatStr, timeStr[0], this.timeFormatStr, -1);

            } else if (records[i - 1] == 'TIME') {
                let timeStr = records[i].split('T')[0].split('.');
                cellData.value = this.handleDateTime(null, null, timeStr[0], this.timeFormatStr, 1);
            } else if (records[i - 1] == 'DATE') {
                let dateList = records[i].split('T')[0].split('-');
                cellData.value = this.handleDateTime(dateList, this.dateFormatStr, null, null, 0);
            } else if (records[i - 1] == 'CURRENCY') {
                this.currencyIndexCounter.push(Math.floor(i/2));
                if (records[i] === '' || typeof records[i] === 'object') {
                    cellData.value = '';
                } else if (isFormattedCurrencyText(records[i])) {
                    cellData.value = records[i];
                    isFormattedCurrency = true;
                } else {
                    const scale = Number.isFinite(this.currencyFormat) ? this.currencyFormat : 0;
                    cellData.value = this.currencySymbols[this.currencyLabel] + '' + Number(records[i]).toFixed(scale);
                }
            } else if (records[i - 1] == 'NUMBER') {
                cellData.value = Number(records[i]).toFixed(this.numberFormat);
            } else { 
                cellData.value = records[i]; 
            }
            const nowrapStyle = isFormattedCurrency ? '; white-space: nowrap;' : '';
            cellData.style = (index%2 == 0) ? `border: 1px solid black; text-align: center; background-color:transparent;font-family:${this.recordDataFontFamily}${nowrapStyle}` : `border: 1px solid black; text-align: center; background-color:#d9d9d9; font-family:${this.recordDataFontFamily}${nowrapStyle}`;                                    
            cellData.imgcell = false;
            if (records[i - 1] == 'CURRENCY' || records[i - 1] == 'NUMBER' || records[i - 1] == 'BOOLEAN') {
                // an amount that may not wrap needs a column wide enough for it, or it runs into the next cell
                cellData.width = isFormattedCurrency ? `${Math.max(30, String(cellData.value).length * 7 + 12)}px` : '30px';
            }
            else if (records[i - 1] == 'ID') {
                cellData.width = '60px';
            }
            else {
                cellData.width = '100px';
            }
        }
        return cellData;
    }

    assignTotalCellValue(cellData, rawValue, colIndex, rowKey) {
        if (Array.isArray(rawValue)) {
            const lines = rawValue
                .filter((line) => line != null && line !== '')
                .map((line, lineIdx) => ({
                    value: typeof line === 'object' ? JSON.stringify(line) : String(line),
                    key: `${rowKey}-${colIndex}-${lineIdx}`
                }));
            cellData.lines = lines;
            cellData.hasLines = lines.length > 0;
            cellData.nowrap = lines.length > 0;
            cellData.value = '';
            return;
        }
        if (rawValue == null || rawValue === '' || typeof rawValue === 'object') {
            cellData.value = '';
            return;
        }
        if (isFormattedCurrencyText(rawValue)) {
            cellData.value = rawValue;
            cellData.nowrap = true;
            return;
        }
        const scale = Number.isFinite(this.currencyFormat) ? this.currencyFormat : 0;
        const formatted = Number(rawValue).toFixed(scale);
        if (this.currencyIndexCounter.includes(colIndex)) {
            cellData.value = this.currencySymbols[this.currencyLabel] + '' + formatted;
        } else {
            cellData.value = formatted;
        }
    }

    /**
     * handleChart(): In the following function, we are creating a data for the chart to display on UI
     */
    handleChart() {
        let index = this.tableheaders.indexOf(this.selGraphvalue);
        if (index < 0 || this.subtotalLabel.length === 0) {
            return;
        }
        const grandTotalRaw = this.grandTotalVals[index];
        const isMixedChartColumn = Array.isArray(grandTotalRaw)
            || (typeof grandTotalRaw === 'string' && grandTotalRaw.trim() !== '' && Number.isNaN(Number(grandTotalRaw)))
            || this.subtotalVal.some((row) => {
                const cell = row ? row[index] : undefined;
                return Array.isArray(cell)
                    || (typeof cell === 'string' && cell.trim() !== '' && Number.isNaN(Number(cell)));
            });
        if (isMixedChartColumn) {
            this.displayChart = false;
            this.chartList = [];
            return;
        }
        for (let i = 0; i < this.subtotalLabel.length; i++) {
            let percent = (Number(this.subtotalVal[i][index]) / this.grandTotalVals[index]) * 100;
            // a currency total keeps its currency text (for example "$1,200.00"); other numbers stay rounded as before
            const totalText = this.subtotalText[i] ? this.subtotalText[i][index] : undefined;
            const barValue = isFormattedCurrencyText(totalText) && totalText !== 'Empty' ? totalText : Math.round(Number(this.subtotalVal[i][index]));
            // the labels above a bar need room too: a taller bar runs out of the chart into the next section
            let chartVal = { 'label': this.subtotalLabel[i], 'percent': Math.round(percent, 2) + '%', 'height': 'height :' + Math.min(Number(Math.round(percent, 2)) + 6, 88) + `%; background : ${this.barChartColor}`, 'width': 'width : ' + (95) / this.subtotalLabel.length + '%;', 'value': barValue };
            this.chartList.push(chartVal);
        }
    }

    /**
     * handleDateTime takes the following paremters:
     *  1. dateList : This dateList is the obtained after splitting the date values (for example: 2023-08-11 will be converted into a list [2023,08,11]). However, the order may change based on the input parameter and also other factors like dateFormatStr
     *  2. dateFormatStr : This is a String which specifies the format of the date at the final step (for exmaple: 01/08/2023 or 01-08-2023)
     *  3. timeStr : This is a list containing Time values (for example: 04:52:08.000+0000 will be converted to a list [04:52:08,000+0000])
     *  4. timeFormatStr : This string specifies the format of the time in the output text (for example: HH:MM:SS or HH:MM)
     *  5. valKey : value  = -1
     */
    handleDateTime(dateList, dateFormatStr, timeStr, timeFormatStr, valKey) {
        if (dateList != null && dateFormatStr != null) {
            var dateIndex = [];
            var dateFormatted = '';
            var timeFormatted = '';
            var time;

            if(dateFormatStr.includes('*')){
                var numDateFormat = Number(dateFormatStr.substring(0, dateFormatStr.length - 2));
                var dateFormatSep = dateFormatStr.charAt(dateFormatStr.length - 2);
            }
            else{
                var numDateFormat = Number(dateFormatStr.substring(0, dateFormatStr.length - 1));
                var dateFormatSep = dateFormatStr.charAt(dateFormatStr.length - 1);
            }  

            while (numDateFormat > 0) {
                let rem = Number(numDateFormat % 10);
                if ((Number(rem - 4)) < 0) {
                    dateIndex.unshift(0);
                }
                else {
                    let key = Number(rem) - 4;
                    dateIndex.unshift(key);
                }
                numDateFormat = Math.floor(Number(numDateFormat) / 10);
            }

            if (dateFormatStr.includes('4') && !dateFormatStr.includes('*')) {
                dateFormatted = dateList[dateIndex[0]] + dateFormatSep + dateList[dateIndex[1]] + dateFormatSep + dateList[dateIndex[2]];
            }
            else if (dateFormatStr.includes('2') && !dateFormatStr.includes('*')) {
                dateFormatted = dateList[dateIndex[0]] + dateFormatSep + dateList[dateIndex[1]] + dateFormatSep + dateList[dateIndex[2]].substring(2);
            }
            else if (dateFormatStr.includes('4') && dateFormatStr.includes('*')) {
                let mnthIndex = dateIndex.indexOf(1);
                dateList[dateIndex[mnthIndex]] = this.monthLstHalf[Number(dateList[1])];
                dateFormatted = dateList[dateIndex[0]] + dateFormatSep + dateList[dateIndex[1]] + dateFormatSep + dateList[dateIndex[2]];
            }
            else if (dateFormatStr.includes('2') && dateFormatStr.includes('*')) {
                    let mnthIndex = dateIndex.indexOf(1);
                    dateList[dateIndex[mnthIndex]] = this.monthLstHalf[Number(dateList[1])];
               dateFormatted = dateList[dateIndex[0]] + dateFormatSep + dateList[dateIndex[1]] + dateFormatSep + dateList[dateIndex[2]].substring(2);
            }
        }

        if (timeStr != null && timeFormatStr != null) {
            if (timeFormatStr.includes('4')) {

                time = String(timeStr).split(':');
                let hr = Number(String(timeStr).split(':')[0]);

                if (hr <= 12) {
                    if (timeFormatStr.includes('3'))
                        timeFormatted = timeStr + ' AM';
                    else
                        timeFormatted = time[0] + ':' + time[1] + ' AM';
                }
                else {

                    if (timeFormatStr.includes('3'))
                        timeFormatted = (Number(String(timeStr).split(':')[0])-12) + ':' + String(timeStr).split(':')[1] + ':' + String(timeStr).split(':')[2] + ' PM';
                    else
                        timeFormatted = (Number(String(timeStr).split(':')[0])-12) + ':' + String(timeStr).split(':')[1]  + ' PM';
                }
            }
            else {
                if (timeFormatStr.includes('3'))
                    timeFormatted = timeStr;
                else
                    timeFormatted = String(timeStr).split(':')[0] + ':' + String(timeStr).split(':')[1];
            }
        }

        if (valKey == 0) {
            return dateFormatted + ' ' + timeFormatted;
        }
        else if (valKey < 0) {
            return dateFormatted;
        }
        else if (valKey > 0) {
            return timeFormatted;
        }
    }

    renderedCallback() {
        let elementDiv = this.template.querySelector(`[data-id="${this.index}"]`);
        if (elementDiv) {
            const childContent = new CustomEvent('childcontent', { detail: { content: elementDiv, index: this.index } });
            this.dispatchEvent(childContent);
            this.dispatchEvent(new CustomEvent('showgenerate', { bubbles: true , composed : true, detail: 'loaded' }));
        }
    }
}