/* The DisplayPDFController class orchestrates 
 * PDF generation from templates, manages attachments
 * to records like Quotes, and handles content versions. 
 * With error handling and logging, it 
 * ensures smooth operations. Its integration with Aura components 
 * streamlines PDF management, offering a robust solution for 
 * generating, managing, and displaying PDF documents within 
 * Salesforce applications while maintaining data integrity and user experience.
 */


/**
 * @description Represents the DisplayPDFController class, which is a global class with sharing.
 *              This class provides functionality related to displaying PDF files.
 */
global with sharing class DisplayPDFController 
{
    /**
     * @description Instance of the Safely class for safe operations.
     */
    public static Safely safe = new Safely();
    
     public String sampleStyle {get; set;}
     public String marginHeightValue {get; set;}
     public String marginFirstHeightValue {get; set;}
     
    /**
     * @description URL of the image to be displayed.
     */
    public String imageURL {get; set;}
    
    /**
     * @description Flag indicating whether to display all pages.
     */
    public String showAllPages {get; set;}
    
    /**
     * @description Flag indicating whether to use default CSS styles.
     */
    public Boolean defaultCSS {get; set;}

    /**
     * @description    True when the document has text that the standard PDF font cannot print (Cyrillic, Greek, Arabic,
     *                 Chinese, Japanese, ...): the page then prints the whole document in Arial Unicode MS, the font the
     *                 Visualforce PDF engine has for those scripts. Without it such text is missing from the PDF.
     */
    public Boolean getUseUnicodeFont() {
        return needsUnicodeFont(String.join(new List<String>{ displayText, leftheadertext, centerheadertext, rightheadertext,
            leftfirstheadertext, centerfirstheadertext, rightfirstheadertext, leftfootertext, centerfootertext, rightfootertext }, ' '));
    }

    private static final Set<Integer> WINDOWS_1252_EXTRAS = new Set<Integer>{ 8364, 8218, 402, 8222, 8230, 8224, 8225, 710,
        8240, 352, 8249, 338, 381, 8216, 8217, 8220, 8221, 8226, 8211, 8212, 732, 8482, 353, 8250,
        339, 382, 376 };

    /**
     * @description    Chinese and Japanese text has no spaces, and the PDF engine only breaks a line at a space (a zero width
     *                 space is not accepted), so a long paragraph stayed on one line and the part beyond the page edge was
     *                 lost. A space is put between two adjacent characters of those scripts, inside a span that the page
     *                 styles with a 1px font (class cs), so that the engine can break the line anywhere in the run and the
     *                 text still looks closed. HTML tags and attributes are not touched.
     * @param          html  text or HTML of the document
     * @return         String the same text with break opportunities
     */
    @TestVisible
    private static String addCjkLineBreaks(String html) {
        if (html == null) {
            return null;
        }
        // The text is copied in pieces, cut where a break goes: a list with one number per character used up the heap of a long
        // document (25 MB for 1.8 MB of text).
        List<String> pieces = new List<String>();
        Integer pieceStart = 0;
        Boolean inTag = false;
        Integer previous = 0;
        Integer length = html.length();
        for (Integer i = 0; i < length; i++) {
            Integer code = html.charAt(i);
            if (code == 60) {
                inTag = true;
            } else if (code == 62) {
                inTag = false;
            }
            if (code >= 12288 && !inTag && isCjk(code) && isCjk(previous)) {
                pieces.add(html.substring(pieceStart, i));
                pieces.add(CJK_BREAK);
                pieceStart = i;
            }
            previous = inTag ? 0 : code;
        }
        if (pieces.isEmpty()) { return html; }
        pieces.add(html.substring(pieceStart));
        return String.join(pieces, '');
    }

    private static final String CJK_BREAK = '<span class="cs"> </span>';

    private static Boolean isCjk(Integer code) {
        return (code >= 12288 && code <= 12543)       // CJK punctuation, Hiragana, Katakana
            || (code >= 13312 && code <= 19903)       // CJK extension A
            || (code >= 19968 && code <= 40959)       // CJK ideographs
            || (code >= 65280 && code <= 65519);      // full width forms
    }

    // Characters that print nothing: byte order mark (FEFF), zero width space / non-joiner / joiner (200B-200D), left/right marks (200E, 200F),
    // word joiner (2060). The rich-text editor leaves <span class="ql-cursor">FEFF</span> in saved content; counting it as "non-Latin text" switched
    // whole documents to Arial Unicode MS on the server route (found by docs/experiments/build-parity). Real scripts that use these marks contain
    // letters of their own, which still switch the font.
    private static final Set<Integer> INVISIBLE_CHARACTERS = new Set<Integer>{ 65279, 8203, 8204, 8205, 8206, 8207, 8288 };

    /**
     * @description    Whether the text has a character outside Western European Latin (Latin-1 and the Windows-1252 punctuation).
     * @param          text  text of the document
     * @return         Boolean true when the Unicode font is needed
     */
    @TestVisible
    private static Boolean needsUnicodeFont(String text) {
        if (text == null) {
            return false;
        }
        for (Integer i = 0; i < text.length(); i++) {
            Integer code = text.charAt(i);
            if (code > 255 && !WINDOWS_1252_EXTRAS.contains(code) && !INVISIBLE_CHARACTERS.contains(code)) {
                return true;
            }
        }
        return false;
    }
    
    /**
     * @description Text to be displayed on the page.
     */
    public String displayText {get; set;}
    
    /**
     * @description Flag indicating whether to display page sequence.
     */
    public Boolean displaypagesequence {get; set;}
    
    /**
     * @description Number of header sections.
     */
    public Integer headersectionsCount {get; set;}
    
    /**
     * @description Number of first header sections.
     */
    public Integer headerfirstsectionsCount {get; set;}
    
    /**
     * @description Number of footer sections.
     */
    public Integer footersectionsCount {get; set;}
    
    /**
     * @description Text for the left side of the header.
     */
    public String leftheadertext {get; set;}
    public String leftheaderstyle {get; set;}
    public String headerHeight {get; set;}
    
    /**
     * @description Text for the center of the header.
     */
    public String centerheadertext {get; set;}
    
    /**
     * @description Text for the right side of the header.
     */
    public String rightheadertext {get; set;}
    
    /**
     * @description Text for the first left side of the header.
     */
    public String leftfirstheadertext {get; set;}
    
    /**
     * @description Text for the first center of the header.
     */
    public String centerfirstheadertext {get; set;}
    
    /**
     * @description Text for the first right side of the header.
     */
    public String rightfirstheadertext {get; set;}
    
    /**
     * @description Text for the left side of the footer.
     */
    public String leftfootertext {get; set;}
    
    /**
     * @description Text for the center of the footer.
     */
    public String centerfootertext {get; set;}
    
    /**
     * @description Text for the right side of the footer.
     */
    public String rightfootertext {get; set;}
    
    /**
     * @description Size of the page.
     */
    public static String pageSize {get;set;}
    /**
     * @description Array containing characters to be decoded in HTML entities.
     */
    private static final String[] html_DECODED  = new String[]{ '&', '<', '>', '"', '\''};
    /**
     * @description Array containing corresponding HTML encoded values.
     */
	private static final String[] html_ENCODED  = new String[]{ '&amp;', '&lt;', '&gt;', '&quot;', '&#39;' };
    
    public static String selectedPageSize {get;set;}
    public static String selectedSize {get;set;}
    public static String selectedPageOrientation {get;set;}
    public static Boolean isLandscape {get;set;}
    public static Boolean isNoHeader {get;set;}
    public static String headerRelative {get;set;}
    public static String headerFirstRelative {get;set;}
    public static String headerAbsolute {get;set;}
    public static String headerFirstAbsolute {get;set;}
    public Map<String,String> styleList {get; set;} 
    public Map<String,String> sanitizedHeaderJSON {get; set;}
    public Map<String,String> marPadList {get; set;}

    // The page renderAsPdfLWC makes a PDF by default. With the parameter engine=html it returns its HTML instead (renderAs is left empty,
    // the table stylesheet is written inline): that HTML is what the direct PDF engine (PdfEngine, Blob.toPdf) turns into a PDF.
    public static Boolean isHtmlRequested(Map<String, String> pageParameters) {
        return pageParameters != null && pageParameters.get('engine') == 'html';
    }
    public Boolean htmlMode { get { return isHtmlRequested(ApexPages.currentPage().getParameters()); } }
    public String pageRenderAs { get { return htmlMode ? null : 'pdf'; } }
    public String inlineRteCss { get { return htmlMode ? PdfEngine.rteTableCss() : ''; } }

    private static final Pattern IMG_TAG_PATTERN = Pattern.compile('(?i)<img\\b[^>]*>');
    private static final Pattern SRC_ATTR_PATTERN = Pattern.compile('(?i)\\ssrc\\s*=\\s*(["\'])(.*?)\\1');
    private static final Pattern STYLE_ATTR_PATTERN = Pattern.compile('(?i)\\bstyle\\s*=\\s*(["\'])(.*?)\\1');
    private static final Pattern DEFAULT_MAX_HEIGHT_PATTERN = Pattern.compile('(?i)\\bmax-height\\s*:\\s*100%');
    private static final Pattern DEFAULT_IMG_DECL_PATTERN = Pattern.compile('(?i)^(max-height\\s*:\\s*100%|max-width\\s*:\\s*100%|width\\s*:\\s*80%)$');

    /**
     * @description Computes the usable image height in px for a header or footer band by subtracting its top and
     *              bottom paddings from its height, floored at 10px.
     */
    public static String bandImageHeight(Map<String, Object> band) {
        if (band == null) {
            return null;
        }
        Integer h = parsePx(band.get('height'));
        if (h == null) {
            return null;
        }
        Integer padTop = parsePx(band.get('paddingtop'));
        Integer padBottom = parsePx(band.get('paddingbottom'));
        Integer usable = Math.max(10, h - (padTop == null ? 0 : padTop) - (padBottom == null ? 0 : padBottom));
        return String.valueOf(usable) + 'px';
    }

    private static Integer parsePx(Object raw) {
        if (raw == null) {
            return null;
        }
        Matcher parts = LENGTH_PATTERN.matcher(String.valueOf(raw));
        if (!parts.matches()) {
            return null;
        }
        String unit = parts.group(2) == null ? 'px' : parts.group(2).toLowerCase();
        return (Decimal.valueOf(parts.group(1)) * PX_PER_UNIT.get(unit)).intValue();
    }

    private static final Pattern LENGTH_PATTERN = Pattern.compile('(?i)^\\s*(-?\\d+(?:\\.\\d+)?)\\s*(px|mm|cm|inch|in|%)?\\s*$');
    // CSS pixels per unit; a percentage is taken of the height of an A4 page
    private static final Map<String, Decimal> PX_PER_UNIT = new Map<String, Decimal>{
        'px' => 1, 'mm' => 3.7795275, 'cm' => 37.795275, 'in' => 96, 'inch' => 96, '%' => 11.23
    };

    // a header height in any unit as whole pixels (the layout adds to it); anything unreadable is returned as it is
    @TestVisible
    private static String asPx(String length) {
        Integer px = parsePx(length);
        return px == null ? length : px + 'px';
    }

    // CSS calls an inch "in"; the page settings saved "inch", which the PDF ignored
    @TestVisible
    private static String cssUnits(String properties) {
        return properties.replaceAll('(\\d)inch\\b', '$1in');
    }

    // the chosen line spacing of the page body (nothing when it was never chosen)
    @TestVisible
    private static String withLineSpacing(String body, Object spacing) {
        String value = String.valueOf(spacing);
        return spacing == null || !Pattern.matches('\\d+(\\.\\d+)?', value) ? body : '<div style="line-height:' + value + ';">' + body + '</div>';
    }

    /**
     * @description Fits editor-default images (those with max-height:100%) to the band height so Blob.toPdf
     *              and the canvas draw them without stretching or clipping, leaving custom-styled images untouched.
     */
    public static String fitBandImages(String html, String bandHeight) {
        if (String.isBlank(html) || !html.toLowerCase().contains('<img')) {
            return html;
        }
        Integer targetPx = parsePx(bandHeight);
        if (targetPx == null) {
            return html;
        }
        Integer heightPx = Math.max(10, targetPx);

        Matcher imgMatcher = IMG_TAG_PATTERN.matcher(html);
        String out = '';
        Integer last = 0;
        while (imgMatcher.find()) {
            out += html.substring(last, imgMatcher.start());
            out += fitSingleImgTag(imgMatcher.group(0), heightPx);
            last = imgMatcher.end();
        }
        out += html.substring(last);
        return out;
    }

    private static String fitSingleImgTag(String tag, Integer heightPx) {
        Matcher styleMatcher = STYLE_ATTR_PATTERN.matcher(tag);
        if (!styleMatcher.find()) {
            return tag;
        }
        String quote = styleMatcher.group(1);
        String styleBody = styleMatcher.group(2);
        if (!DEFAULT_MAX_HEIGHT_PATTERN.matcher(styleBody).find()) {
            return tag;
        }
        List<String> kept = new List<String>{ 'height:' + heightPx + 'px', 'width:auto' };
        for (String decl : styleBody.split(';')) {
            String trimmed = decl.trim();
            if (String.isBlank(trimmed) || DEFAULT_IMG_DECL_PATTERN.matcher(trimmed).matches()) {
                continue;
            }
            kept.add(trimmed);
        }
        String newStyle = 'style=' + quote + String.join(kept, '; ') + ';' + quote;
        return tag.substring(0, styleMatcher.start()) + newStyle + tag.substring(styleMatcher.end());
    }

    /**
     * @description Makes repeated Salesforce image URLs unique across HTML parts by appending a dxi query parameter
     *              on the second and later uses so Blob.toPdf does not reuse the first occurrence's cached dimensions.
     * @param htmlParts Ordered list of HTML fragments (e.g., headers, first-page headers, footers, body).
     * @return List<String> New list with the same length and indices, with repeated internal image URLs disambiguated.
     */
    public static List<String> makeRepeatedImageUrlsUnique(List<String> htmlParts) {
        if (htmlParts == null) {
            return null;
        }
        Map<String, Integer> seenCounts = new Map<String, Integer>();
        List<String> result = new List<String>();
        for (String part : htmlParts) {
            if (String.isBlank(part) || !part.toLowerCase().contains('<img')) {
                result.add(part);
                continue;
            }
            result.add(rewriteRepeatedImgSrcs(part, seenCounts));
        }
        return result;
    }

    private static String rewriteRepeatedImgSrcs(String html, Map<String, Integer> seenCounts) {
        Matcher imgMatcher = IMG_TAG_PATTERN.matcher(html);
        List<String> pieces = new List<String>();
        Integer last = 0;
        while (imgMatcher.find()) {
            pieces.add(html.substring(last, imgMatcher.start()));
            pieces.add(rewriteSingleImgSrc(imgMatcher.group(0), seenCounts));
            last = imgMatcher.end();
        }
        if (pieces.isEmpty()) {
            return html;
        }
        pieces.add(html.substring(last));
        return String.join(pieces, '');
    }

    private static String rewriteSingleImgSrc(String tag, Map<String, Integer> seenCounts) {
        Matcher srcMatcher = SRC_ATTR_PATTERN.matcher(tag);
        if (!srcMatcher.find()) {
            return tag;
        }
        String rawUrl = srcMatcher.group(2);
        String trimmedUrl = rawUrl == null ? '' : rawUrl.trim();
        if (!isInternalImageUrl(trimmedUrl)) {
            return tag;
        }
        String canonicalUrl = stripDxiParam(trimmedUrl);
        Integer count = seenCounts.containsKey(canonicalUrl) ? seenCounts.get(canonicalUrl) + 1 : 1;
        seenCounts.put(canonicalUrl, count);
        if (count == 1) {
            return tag;
        }
        String uniqueUrl = canonicalUrl + (canonicalUrl.contains('?') ? '&' : '?') + 'dxi=' + count;
        return tag.substring(0, srcMatcher.start(2)) + uniqueUrl + tag.substring(srcMatcher.end(2));
    }

    private static Boolean isInternalImageUrl(String url) {
        return url.startsWith('/sfc/servlet.shepherd/')
            || url.startsWith('/servlet/servlet.FileDownload')
            || url.startsWith('/servlet/servlet.ImageServer');
    }

    private static String stripDxiParam(String url) {
        Integer qIdx = url.indexOf('?');
        if (qIdx < 0) {
            return url;
        }
        String base = url.substring(0, qIdx);
        String query = url.substring(qIdx + 1);
        List<String> kept = new List<String>();
        for (String param : query.split('&')) {
            if (String.isBlank(param) || param == 'dxi' || param.startsWith('dxi=')) {
                continue;
            }
            kept.add(param);
        }
        return kept.isEmpty() ? base : base + '?' + String.join(kept, '&');
    }


    /**
    * @description Constructor for the DisplayPDFController class.
    *              This constructor initializes a new instance of the DisplayPDFController class.
    */
    public DisplayPDFController() {
        try {
            styleList = new Map<String,String>();
            headerRelative = null;
            headerAbsolute = null;
            headerFirstRelative = null;
            headerFirstAbsolute = null;
            isNoHeader = null;
            selectedPageSize = null;
            selectedPageOrientation = null;
            selectedSize = null;
            isLandscape = null;
            showAllPages =  'All Pages';
            displaypagesequence = false;
            Document__c docrec = new Document__c();
            String inputparam = ApexPages.currentPage().getParameters().get('documentid');
            inputparam = String.escapeSingleQuotes(inputparam);
            if (inputparam.length()>20){
                List<String> inputparamlist = inputparam.split(','); 
                List<Document__c> docList= [SELECT Id, Document_Body__c, Document_Content__c, Document_Template__r.Watermark_Data__c, Document_Template__r.PDF_Page_Properties__c,Sequence__c      
                                  			FROM Document__c WHERE Id IN :inputparamlist WITH SECURITY_ENFORCED ORDER BY Sequence__c ];
                String contentData='';
                for (Document__c eachDocList: docList){
                    contentData += eachDocList.Document_Body__c;
                }
                docrec.Document_Body__c = contentData;
                docrec.Document_Content__c = docList[0].Document_Content__c;
                docrec.Document_Template__r = new Document_Template__c();
                docrec.Document_Template__r.PDF_Page_Properties__c = docList[0].Document_Template__r.PDF_Page_Properties__c;
                docrec.Document_Template__r.Watermark_Data__c = docList[0].Document_Template__r.Watermark_Data__c;
            }
            else if (inputparam != null){
                List<Document__c> docList= [SELECT Id, Document_Body__c, Document_Content__c, Document_Template__r.Watermark_Data__c, Document_Template__r.PDF_Page_Properties__c,Sequence__c      
                                  			FROM Document__c WHERE External_Id__c =: inputparam OR Id =: inputparam WITH SECURITY_ENFORCED ORDER BY Sequence__c ];
                String contentData='';
                for (Document__c eachDocList: docList){
                    contentData = eachDocList.Document_Body__c != null ? contentData + eachDocList.Document_Body__c : contentData;
                }
                docrec.Document_Body__c = contentData;
                docrec.Document_Content__c = docList[0].Document_Content__c;
                docrec.Document_Template__r = new Document_Template__c();
                docrec.Document_Template__r.PDF_Page_Properties__c = docList[0].Document_Template__r.PDF_Page_Properties__c;
                docrec.Document_Template__r.Watermark_Data__c = docList[0].Document_Template__r.Watermark_Data__c;
            }
            
            else {
            docrec = [SELECT Id, Document_Body__c, Document_Content__c, Document_Template__r.Watermark_Data__c, Document_Template__r.PDF_Page_Properties__c      
                                  FROM Document__c 
                                  WHERE Id = :inputparam WITH SECURITY_ENFORCED];
            }
            //System.debug('docrec -->'+ docrec);
            // a template without saved Page Properties (never opened in the designer) uses the designer's defaults
            String savedProperties = docrec.Document_Template__r.PDF_Page_Properties__c;
            savedProperties = String.isBlank(savedProperties) ? savedProperties : cssUnits(savedProperties);
            Map<String, Object> m =  (Map<String, Object>) JSON.deserializeUntyped(String.isBlank(savedProperties) ? DefaultPageProperties.JSON_TEXT : savedProperties);
            Map<String,Object> m1 = (Map<String,Object>) JSON.deserializeUntyped(JSON.serialize(m.get('pagePropCSS')));
            Map<String,Object> pageProperries = (Map<String,Object>) JSON.deserializeUntyped(JSON.serialize(m.get('pageMargins'))); 
            Map<String,Object> footerMapJSON = (Map<String,Object>) JSON.deserializeUntyped(JSON.serialize(m.get('footerJSONVal')));
            Map<String,Object> headerMapJSON = (Map<String,Object>) JSON.deserializeUntyped(JSON.serialize(m.get('headerJSONVal')));
            Map<String,Object> headerPropertiesLst = (Map<String,Object>) JSON.deserializeUntyped(JSON.serialize(m.get('headerProperties')));
            Map<String, Object> normalHeaders = (Map<String, Object>) headerPropertiesLst.get('normalHeaders');
            Map<String, Object> firstPageHeaders = (Map<String, Object>) headerPropertiesLst.get('firstPageHeaders');
            Map<String,Object> footerPropertiesLst = (Map<String,Object>) JSON.deserializeUntyped(JSON.serialize(m.get('footerProperties')));
            String height = asPx((String) normalHeaders.get('height'));
            String firstPageHeight = asPx((String) firstPageHeaders.get('height'));
            String normalBandHeight = bandImageHeight(normalHeaders);
            String firstBandHeight = bandImageHeight(firstPageHeaders);
            String footerBandHeight = bandImageHeight(footerPropertiesLst);

            Map<String, String> headerPropertiesMap = new Map<String, String>();
            styleList.put('header_left',  (String)headerMapJSON.get('header_left'));
            styleList.put('header_center',  (String)headerMapJSON.get('header_center'));
            styleList.put('header_right',  (String)headerMapJSON.get('header_right'));
            styleList.put('first_header_left',  (String)headerMapJSON.get('first_header_left'));
            styleList.put('first_header_center',  (String)headerMapJSON.get('first_header_center'));
            styleList.put('first_header_right',  (String)headerMapJSON.get('first_header_right'));
            styleList.put('header_right_landscape',  (String)headerMapJSON.get('header_left_landscape'));
            styleList.put('header_center_landscape',  (String)headerMapJSON.get('header_center_landscape'));
            styleList.put('header_left_landscape',  (String)headerMapJSON.get('header_right_landscape'));
            styleList.put('first_header_left_landscape',  (String)headerMapJSON.get('first_header_left_landscape'));
            styleList.put('first_header_center_landscape',  (String)headerMapJSON.get('first_header_center_landscape'));
            styleList.put('first_header_right_landscape',  (String)headerMapJSON.get('first_header_right_landscape'));
            styleList.put('footer_right',  (String)footerMapJSON.get('footer_right'));
            styleList.put('footer_center',  (String)footerMapJSON.get('footer_center'));
            styleList.put('footer_left',  (String)footerMapJSON.get('footer_left'));
            
            sanitizedHeaderJSON = DisplayPDFController.getSanitizedHeaderJSON(styleList);
            Map<String, String> pageSetup = resolvePageSetup(
                ApexPages.currentPage().getParameters().get('selectedPageSize'),
                ApexPages.currentPage().getParameters().get('selectedPageOrientation'),
                savedProperties
            );
            selectedPageSize = pageSetup.get('size');
            selectedPageOrientation = pageSetup.get('orientation');
            selectedSize = pageSizeCss(selectedPageSize, selectedPageOrientation);
            isLandscape = selectedPageOrientation == 'Landscape';

            DxTemplates_VF_Style__mdt[] stylesLst = [select Id, Label, MasterLabel,DeveloperName,  CSS_Style_List__c from DxTemplates_VF_Style__mdt with USER_MODE];
            for(DxTemplates_VF_Style__mdt style: stylesLst){
                styleList.put(style.label, style.CSS_Style_List__c);
            }
            if (docrec.Document_Template__r.Watermark_Data__c != null) {
                String inputStr =  docrec.Document_Template__r.Watermark_Data__c;
                String contentVersionID;
                String pageOption;
                
                List<Object> jsonObjectList = (List<Object>) JSON.deserializeUntyped(inputStr);
                
                for (Object obj : jsonObjectList) {
                    Map<String, Object> jsonObject = (Map<String, Object>) obj;
                    if (jsonObject.get('isPrimary') != null && (Boolean) jsonObject.get('isPrimary')) {
                        contentVersionID = (String) jsonObject.get('contentVersionID');
                        pageOption = (String) jsonObject.get('pageOption');
                        pageOption = pageOption.substring(0, pageOption.indexOf(' - '));
                    }
                }
				showAllPages = pageOption;
                deFaultCSS = false;
                // relative, like every other picture: the org address cannot be reached by a portal user
                imageURL = '/sfc/servlet.shepherd/version/renditionDownload?rendition=ORIGINAL_Png&versionId=' + contentVersionID;
            }
            else{
                showAllPages = 'All Pages';
                defaultCSS = true;  
            } 
            if(inputparam != null){
                displayText = String.escapeSingleQuotes(docrec.Document_Body__c).replace('\\', '');
                displayText = addCjkLineBreaks(displayText);       
            } else {
                displayText = 'ID not found ' + inputparam;
            }
            String headerDisplayMode = 'all';
            if(docrec.Document_Content__c != null){
                Map<String, Object> mapjson = (Map<String, Object>) JSON.deserializeUntyped(docrec.Document_Content__c);  
                isNoHeader = mapjson.containsKey('header')?false:true;
                if(mapjson.containsKey('header')){
                    List<Object> headerListObject = new List<Object>();
                    Map<String, Object> headerMap = (Map<String, Object>) mapjson.get('header');
                    headerDisplayMode = headerModeFromMap(headerMap);
                    headersectionsCount = Integer.valueOf(headerMap.get('sectionsCount'));
                    headerfirstsectionsCount = Integer.valueOf(headerMap.get('sectionsFirstCount'));
                    joinBandColumns(sanitizedHeaderJSON, 'header', headersectionsCount);
                    joinBandColumns(sanitizedHeaderJSON, 'first_header', headerfirstsectionsCount);
                    headerListObject = (List<Object>) headerMap.get('sectionsContent'); 

                    if(!headerListObject.isEmpty()){
                        Boolean hasUniqueFirstHeader = headerfirstsectionsCount != null && headerfirstsectionsCount > 0;
                        String firstHeaderBandHeight = hasUniqueFirstHeader ? firstBandHeight : normalBandHeight;
                        for(Object objrec : headerListObject){
                            Map<String, Object> wrec = (Map<String, Object>) objrec;  
                            if(wrec.get('indexvar') == 0){
                                leftheadertext = fitBandImages((String) wrec.get('value'), normalBandHeight);
                            } else if(wrec.get('indexvar') == 1){
                                centerheadertext = fitBandImages((String) wrec.get('value'), normalBandHeight);
                            } else if(wrec.get('indexvar') == 2){
                                rightheadertext = fitBandImages((String) wrec.get('value'), normalBandHeight);
                            } else if(wrec.get('indexvar') == 3){
                                leftfirstheadertext = fitBandImages((String) wrec.get('value'), firstHeaderBandHeight);
                            } else if(wrec.get('indexvar') == 4){
                                centerfirstheadertext = fitBandImages((String) wrec.get('value'), firstHeaderBandHeight);
                            } else if(wrec.get('indexvar') == 5){
                                rightfirstheadertext = fitBandImages((String) wrec.get('value'), firstHeaderBandHeight);
                            }
                        }
                        // Header pins belong to the header variant shown on page 1: first-page cells when Unique First Page Header is ticked, otherwise normal cells.
                        List<Object> headerPins = (List<Object>) headerMap.get('pins');
                        if (headerPins != null && !headerPins.isEmpty()) {
                            String styleSuffix = isLandscape ? '_landscape' : '';
                            if (hasUniqueFirstHeader) {
                                List<String> firstCells = new List<String>{ leftfirstheadertext, centerfirstheadertext, rightfirstheadertext };
                                appendBandPins(firstCells, headerfirstsectionsCount, headerPins, new List<String>{
                                    sanitizedHeaderJSON.get('first_header_left' + styleSuffix),
                                    sanitizedHeaderJSON.get('first_header_center' + styleSuffix),
                                    sanitizedHeaderJSON.get('first_header_right' + styleSuffix)
                                });
                                leftfirstheadertext = firstCells[0];
                                centerfirstheadertext = firstCells[1];
                                rightfirstheadertext = firstCells[2];
                            } else if (headersectionsCount != null && headersectionsCount > 0) {
                                List<String> normalCells = new List<String>{ leftheadertext, centerheadertext, rightheadertext };
                                appendBandPins(normalCells, headersectionsCount, headerPins, new List<String>{
                                    sanitizedHeaderJSON.get('header_left' + styleSuffix),
                                    sanitizedHeaderJSON.get('header_center' + styleSuffix),
                                    sanitizedHeaderJSON.get('header_right' + styleSuffix)
                                });
                                leftheadertext = normalCells[0];
                                centerheadertext = normalCells[1];
                                rightheadertext = normalCells[2];
                            }
                        }
                        if (headerfirstsectionsCount == null && headerDisplayMode != 'notFirst'){
                            leftfirstheadertext = leftheadertext;
                            centerfirstheadertext = centerheadertext;
                            rightfirstheadertext = rightheadertext;
                        }
                    }
                }
                if(mapjson.containsKey('footer')){
                    List<Object> footerListObject = new List<Object>();
                    Map<String, Object> footerMap = (Map<String, Object>) mapjson.get('footer');
                    footersectionsCount = Integer.valueOf(footerMap.get('sectionsCount'));
                    joinBandColumns(sanitizedHeaderJSON, 'footer', footersectionsCount);
                    displaypagesequence = (Boolean) footerMap.get('displaypagesequence');
                    footerListObject = (List<Object>) footerMap.get('sectionsContent');
                   
                    if(!footerListObject.isEmpty()){
                        for(Object objrec : footerListObject){
                            Map<String, Object> wrec = (Map<String, Object>) objrec;  
                            if(wrec.get('indexvar') == 0){
                                leftfootertext = fitBandImages((String) wrec.get('value'), footerBandHeight);
                            } else if(wrec.get('indexvar') == 1){
                                centerfootertext = fitBandImages((String) wrec.get('value'), footerBandHeight);
                            } else if(wrec.get('indexvar') == 2){
                                rightfootertext = fitBandImages((String) wrec.get('value'), footerBandHeight);
                            }
                        }
                        List<Object> footerPins = (List<Object>) footerMap.get('pins');
                        if (footerPins != null && !footerPins.isEmpty() && footersectionsCount != null && footersectionsCount > 0) {
                            List<String> footerCells = new List<String>{ leftfootertext, centerfootertext, rightfootertext };
                            appendBandPins(footerCells, footersectionsCount, footerPins, new List<String>{
                                sanitizedHeaderJSON.get('footer_left'),
                                sanitizedHeaderJSON.get('footer_center'),
                                sanitizedHeaderJSON.get('footer_right')
                            });
                            leftfootertext = footerCells[0];
                            centerfootertext = footerCells[1];
                            rightfootertext = footerCells[2];
                        }
                    }
                }
            }
            // (a document without header and footer content keeps its body; this branch used to replace the body with "ID not found")
            Integer heightVal = Integer.valueOf(height.replace('px', ''));
            if(isLandscape == true) {
                //values for firstPage Header
                if(headerfirstsectionsCount != null){
                    headerFirstRelative = 'position:relative; width:100%;overflow:hidden;height:' + firstPageHeight +';';
                    headerFirstAbsolute = 'position:absolute; width:100%;overflow:hidden;height: '+ firstPageHeight+';';
                }
                //values for normal Headers
                //headerRelative = 'position:relative; width:100%;overflow:hidden;height:' +  (Integer.valueOf(height.replace('px', '')) + 80) + 'px;';
                //headerAbsolute = 'position:absolute; width:100%;overflow:hidden; height : '+  (Integer.valueOf(height.replace('px', '')) + 80) + 'px;';

                headerRelative = 'position:relative; width:100%;overflow:hidden; height:' + height + ';';
                headerAbsolute = 'position:absolute; width:100%;overflow:hidden; height: '+ height + ';';

                //marginHeightValue = (Integer.valueOf(height.replace('px', '')) + 80) + 'px';
                //marginFirstHeightValue = (Integer.valueOf(firstPageHeight.replace('px', '')) + 80) + 'px';

                marginHeightValue =  (Integer.valueOf(height.replace('px', '')) + 35) + 'px';
            }
            else {
                 //values for firstPage Header
                if(headerfirstsectionsCount != null){
                    headerFirstRelative = 'position:relative; width:100%;overflow:hidden;height:' + firstPageHeight +';';
                    headerFirstAbsolute = 'position:absolute; width:100%;overflow:hidden;height: '+ firstPageHeight+';';
                }
                //headerRelative = 'position:relative; width:100%;overflow:hidden;height: '+ (Integer.valueOf(height.replace('px', '')) + 30) + 'px;';
                //headerAbsolute = 'position:absolute; width:100%;overflow:hidden;height: '+ (Integer.valueOf(height.replace('px', '')) + 30) + 'px;';

                headerRelative = 'position:relative; width:100%;overflow:hidden;height:' + height + ';';
                headerAbsolute = 'position:absolute; width:100%;overflow:hidden; height : '+ height + ';';

                //marginHeightValue =  (Integer.valueOf(height.replace('px', '')) + 60) + 'px';
                //marginFirstHeightValue = (Integer.valueOf(firstPageHeight.replace('px', '')) + 40) + 'px';

                marginHeightValue =  (Integer.valueOf(height.replace('px', '')) + 30) + 'px'; //height;
            }
            //marginHeightValue =  (Integer.valueOf(height.replace('px', '')) + 10) + 'px';
            // Page 1 uses the normal header band unless a unique first-page header is enabled; keep its top margin aligned with the band shown.
            marginFirstHeightValue = headerfirstsectionsCount != null ? firstPageHeight : height;
            applyHeaderMode(headerDisplayMode, (String) pageProperries.get('margin-top'), height);
            // Flying Saucer caches images by URL and reuses the first occurrence's size; give repeated internal
            // image URLs a unique dxi query parameter so each band or body occurrence renders at its own dimensions.
            List<String> uniqueHtmlParts = makeRepeatedImageUrlsUnique(new List<String>{
                leftheadertext, centerheadertext, rightheadertext,
                leftfirstheadertext, centerfirstheadertext, rightfirstheadertext,
                leftfootertext, centerfootertext, rightfootertext,
                displayText
            });
            leftheadertext = uniqueHtmlParts[0];
            centerheadertext = uniqueHtmlParts[1];
            rightheadertext = uniqueHtmlParts[2];
            leftfirstheadertext = uniqueHtmlParts[3];
            centerfirstheadertext = uniqueHtmlParts[4];
            rightfirstheadertext = uniqueHtmlParts[5];
            leftfootertext = uniqueHtmlParts[6];
            centerfootertext = uniqueHtmlParts[7];
            rightfootertext = uniqueHtmlParts[8];
            displayText = withLineSpacing(uniqueHtmlParts[9], pageProperries.get('line-spacing'));
            if (marPadList == null) {
                marPadList = new Map<String, String>();
            }
            marPadList.put('Margin-top', (String)pageProperries.get('margin-top'));
            marPadList.put('Margin-bottom', (String)pageProperries.get('margin-bottom'));
            marPadList.put('Margin-left', (String)pageProperries.get('margin-left'));
            marPadList.put('Margin-right', (String)pageProperries.get('margin-right'));
            marPadList.put('First-Page-Margin-top', (String)pageProperries.get('margin-top'));
            marPadList.put('First-Page-Margin-bottom', (String)pageProperries.get('margin-bottom'));
            marPadList.put('First-Page-Margin-left', (String)pageProperries.get('margin-left'));
            marPadList.put('First-Page-Margin-right', (String)pageProperries.get('margin-right'));
        } catch(Exception ex) {
            LogHandler.createLog((Id) null,'DisplayPDFController.DisplayPDFController() - Constructor','Template Id-  '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
        }
    }

    //Added by Vivek - Start
        
        /**
     * @description Encodes the input string by replacing specific characters with their corresponding HTML encoded values.
     * @param input The input string to be encoded.
     * @param fromArr Array containing characters to be replaced.
     * @param toArr Array containing corresponding HTML encoded values.
     * @return The encoded string.
     */
    private String encode(String input, String[] fromArr, String[] toArr) {
        if (input == null || input.length() == 0){ return input; }

		for (Integer i = 0; i < fromArr.size(); ++i) {
			input = input.replace(fromArr[i], toArr[i]);
		}
		
		return input; 
	}
    /**
     * @description Encodes the input string using SFDC HTML encoding.
     * @param input The input string to be encoded.
     * @return The encoded string.
     */
    public String SFDC_HTMLENCODE(String input) {
		return encode(input, html_DECODED, html_ENCODED);
	}
    //Added by Vivek- End
    
    /**
     * @description    Generates a document record and inserts it into Salesforce
     * @param          templateId       ID of the document template
     * @param          quoteId          ID of the associated quote
     * @param          pdfbody          Body content of the PDF document
     * @param          pdfheaderfooter  Header and footer content of the PDF document
     * @return         ID               ID of the inserted document record
     */
  /* changes done by reethika Parameter templatedId changed to documentId and document record Insertion
   logic changed to document updation logic*/
    @AuraEnabled
    public static string generateDocument(ID documentId, String quoteId, String pdfbody, String pdfheaderfooter){
        try{
            List<Document__c> doctobeinserted=new List<Document__c>();
            
            Document__c docrec=new Document__c();
            docrec.Document_Content__c=pdfheaderfooter;
            Integer bodyLength = 100000;
            Integer totalDocNumber = (pdfbody.length()/bodyLength) +1;
            List<Document__c> docList = new List<Document__c>();
            Integer startBody=0;
            Integer endBody = 0;
            for (integer i=0; i<totalDocNumber; i++){
                Document__c sectionContentRecord = new Document__c();
                endBody = startBody + bodyLength;
                endBody = endBody>pdfbody.length() ? pdfbody.length() : endBody;
                String contentChunk = pdfbody.substring(startBody, endBody);
                sectionContentRecord.Sequence__c = i;
                sectionContentRecord.Document_Body__c = contentChunk;
                sectionContentRecord.DxCPQ__External_Id__c = documentId;
            	//sectionContentRecord.Document_Template__c = templateId;
            	//sectionContentRecord.Document_Content__c = String.valueof(headerFooterSectionMap).replace('\"header\"=','\"header\":').replace('\"footer\"=','\"footer\":');
                docList.add(sectionContentRecord);
                startBody = endBody;
            }
            
            //docrec.Document_Body__c=pdfbody;
            //docrec.Document_Template__c=templateId;
            docrec.Object_Id__c=quoteId;
            docrec.Id=documentId;
            docrec.DxCPQ__Sequence__c = -1;
            doctobeinserted.add(docrec);
            Savepoint sp = Database.setSavepoint();
            List<Database.SaveResult> sResult = safe.doUpdate(doctobeinserted);
            List<String> errorList = Safely.safeClassExceptionHandlerInsert(sResult);
            if(errorList.size()>0) {
                Database.rollback(sp);
                throw new SafeClassException(String.join( errorList, ', ' ));
            }
            
            List<Database.SaveResult> sResult1 = safe.doInsert(docList);
            List<String> errorList1 = Safely.safeClassExceptionHandlerInsert(sResult1);
            
            if(errorList1.size()>0) {
                Database.rollback(sp);
                throw new SafeClassException(String.join( errorList1, ', ' ));
            }
            List <Id> insertedDocumentIds = new List<Id> ();
            for(Integer i=0;i<sResult1.size();i++) {
                if(sResult1.get(i).isSuccess()) {
                    if(sResult1.get(i).getId() != null) {
                        System.debug('sResult1- '+sResult1.get(i).getId());
                        insertedDocumentIds.add(sResult1.get(i).getId());
                    }
                } else if (!sResult1.get(i).isSuccess()) {
                    Database.Error error = sResult1.get(i).getErrors().get(0);
                    String failedDML = error.getMessage();
                    insertedDocumentIds[i] = null;
                    throw new SafeClassException(String.join( new List<String> {failedDML}, ', '));
                }
            }
            return documentId;
        } catch (Exception ex) {
            LogHandler.createLog((Id) null,'DisplayPDFController.generateDocument()','document Id- '+documentId+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            return null;
        }     
    }
    
    /**
     * @description    Generates a PDF attachment for a given document ID and quote ID
     * @param          documentid  ID of the document for which the PDF is generated
     * @param          quoteId     Quote ID used for naming the PDF attachment
     * @return         ID          ID of the generated PDF attachment
     */
    @AuraEnabled
    public static string generatePDFAttachment(ID documentid, String quoteId, String pageProperties){
        try{
            Pagereference pg = Page.renderAsPdfLWC;
            pg.getParameters().put('documentid', documentid);

            if(pageProperties != null){
                Map<String, Object> jsonDataMap = (Map<String, Object>) JSON.deserializeUntyped(pageProperties);
				selectedPageSize = (String)jsonDataMap.get('pageSize');
                selectedPageOrientation = (String)jsonDataMap.get('pageOrientation');
                selectedSize = pageSizeCss(selectedPageSize, selectedPageOrientation);
                pg.getParameters().put('selectedPageSize', selectedPageSize);
                pg.getParameters().put('selectedPageOrientation', selectedPageOrientation);
            }
            Id insertedattachmentId;
            Attachment objAttachment = new Attachment();
            objAttachment.Name = quoteId+'.pdf';
            objAttachment.ParentId = documentid;
            
            if(!Test.isrunningTest()){
                objAttachment.Body = pg.getContentAsPDF(); 
            } else {
                objAttachment.Body = Blob.valueof('text');
            }
            
            objAttachment.IsPrivate = false;
            // The PDF holds its own copy of the chart images, so the temporary ones can go.
            PdfChartService.removeImages(documentid);
            List<Attachment> atttobeinserted=new List<Attachment>();
            atttobeinserted.add(objAttachment);
            Savepoint sp = Database.setSavepoint();
            List<Database.SaveResult> sResult = safe.doInsert(atttobeinserted);
            List<String> errorList = Safely.safeClassExceptionHandlerInsert(sResult);
            
            if(errorList.size()>0){
                Database.rollback(sp);
                throw new SafeClassException(String.join( errorList, ', ' ));
            }
            
            for(Integer i=0;i<sResult.size();i++){
                if (sResult.get(i).isSuccess()){
                    Id attachmentid=sResult.get(i).getId();
                    if(attachmentid!=null) {
                        insertedattachmentId = attachmentid;
                    }
                }else if (!sResult.get(i).isSuccess()){
                    Database.Error error = sResult.get(i).getErrors().get(0);
                    LogHandler.createLog((Id) null,'DisplayPDFController.generatePDFAttachment()','documentid ->  '+documentid+' '+'Database Error while saving the result --> ',String.valueof(error),'Exception');
                }            
            }
            
            return insertedattachmentId;   
        }
        catch (Exception ex) {
            LogHandler.createLog((Id) null,'DisplayPDFController.generatePDFAttachment()','documentid ->  '+documentid+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            throw new AuraHandledException(ex.getMessage());
        }        
    }
    
    /**
     * @description             Saves a PDF attachment to a Quote record.
     * @param     documentid    (ID) ID of the PDF document to be saved.
     * @param     quoteId       (String) ID of the Quote record to which the PDF will be attached.
     * @param     pdfMode       (String) Mode of the PDF operation.
     * @param     pdfName       (String) Name of the PDF file.
     * @return                  (String) ID of the inserted Attachment record.
     */
    @AuraEnabled
    public static string savePDFtoQuote(ID documentid, String quoteId, String pdfMode, String pdfName){ 
        try{ 
            Attachment arec = [SELECT Name, Body,id FROM Attachment WHERE id = :documentid WITH SECURITY_ENFORCED];
            Attachment objAttachment = New Attachment(Body = arec.Body); 
            objAttachment.name = pdfName+'.pdf';
            objAttachment.parentID = quoteId;
            
            List<Attachment> atttobedeleted=new List<Attachment>();
            atttobedeleted.add(arec);
            Savepoint sp = Database.setSavepoint();
            List<Database.DeleteResult> deleteResult = safe.doDelete(atttobedeleted);
            List<String> errorList = Safely.safeClassExceptionHandlerDelete(deleteResult);
            
            if(errorList.size()>0){
                Database.rollback(sp);
                throw new SafeClassException(String.join( errorList, ', ' ));
            }
            
            Id insertedattachmentId;
            List<Attachment> atttobeinserted=new List<Attachment>();
            atttobeinserted.add(objAttachment);
            List<Database.SaveResult> sResult = safe.doInsert(atttobeinserted);
            List<String> errorList1 = Safely.safeClassExceptionHandlerInsert(sResult);
            
            if(errorList1.size()>0){
                Database.rollback(sp);
                throw new SafeClassException(String.join( errorList1, ', ' ));
            }
            
            for(Integer i=0;i<sResult.size();i++){
                if (sResult.get(i).isSuccess()){
                    Id attachmentid=sResult.get(i).getId();
                    if(attachmentid!=null)
                    {
                        insertedattachmentId=attachmentid;
                    }
                }else if (!sResult.get(i).isSuccess()){
                    Database.Error error = sResult.get(i).getErrors().get(0);
                    LogHandler.createLog((Id) null,'DisplayPDFController.savePDFtoQuote()','documentid ->  '+documentid+' '+'Database Error while saving the result --> ',String.valueof(error),'Exception');
                }                
            }
            return String.Valueof(insertedattachmentId);
        } catch (Exception ex) {
            LogHandler.createLog((Id) null,'DisplayPDFController.savePDFtoQuote()','documentid ->  '+documentid+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            throw new AuraHandledException(ex.getMessage());
        }       
    }    
    
    /**
    * @description    Retrieves the sections of a document template by its ID. changes done by Reethika - Dynamically selected class is called using interface and map is returned from that class
                        Dynamically selected flow will be executed and the string returned from flow is deserailised to map and final map
                        is constructed . mergefieldsclass parameters got changed from size 3 to 4, an extra parameter of replaceData (datatype-Map)
                        is added.
    * @param          templateId   ID of the document template
    * @param          recordId     ID of the record related to the document template
    * @param          objectApiName   API name of the object related to the document template
    * @return         Map<String,Object>  List of document template sections
    */
    /**
    * @description Runs the Apex class and the Flow that a template names (its process) and returns their values, which fill the
    *              %%placeholders%% of the template. Shared by the Generate PDF screen and the generation that runs on the server.
    *              A class or flow that is gone (deleted, deactivated) is skipped and logged instead of stopping the generation.
    */
    public static Map<String,Object> runTemplateProcess(Id templateId, String recordId) {
        Map<String,Object> replaceData = new Map<String,Object>();
        List<Document_Template__c> templateData = [SELECT ClassId__c, FlowId__c FROM Document_Template__c WHERE Id = :templateId WITH SECURITY_ENFORCED];
        if (templateData.isEmpty()) { return replaceData; }
        if (!String.isEmpty(templateData[0].ClassId__c)) {
            List<ApexClass> classnames = [SELECT Name, NamespacePrefix FROM ApexClass WHERE Id = :templateData[0].ClassId__c WITH SECURITY_ENFORCED];
            Type handlerType = classnames.isEmpty() ? null : TypeLookup.forName(classnames[0].Name, classnames[0].NamespacePrefix);
            if (handlerType == null) {
                LogHandler.createLog((Id) null, 'DisplayPDFController.runTemplateProcess()', 'The Apex class of template ' + templateId + ' was not found.', 'The Apex class of the template is missing; its values are left out.', 'Information');
            } else {
                DXHandlerInterface api = (DXHandlerInterface) handlerType.newInstance();
                Map<String,Object> tempData = new Map<String,Object>{ 'templateId' => templateId, 'recordId' => recordId };
                Map<String,Object> fromClass = api.execute(tempData);
                if (fromClass != null) { replaceData.putAll(fromClass); }
            }
        }
        if (!String.isEmpty(templateData[0].FlowId__c)) {
            List<FlowDefinitionView> flownames = [SELECT Label, ApiName, NamespacePrefix, Id, DurableId FROM FlowDefinitionView WHERE ProcessType='AutoLaunchedFlow' AND IsActive=True AND DurableId=:templateData[0].FlowId__c WITH SECURITY_ENFORCED];
            if (flownames.isEmpty()) {
                LogHandler.createLog((Id) null, 'DisplayPDFController.runTemplateProcess()', 'The flow of template ' + templateId + ' is not active or not found.', 'The flow of the template is not active; its values are left out.', 'Information');
            } else {
                Flow.Interview myFlow = String.isBlank(flownames[0].NamespacePrefix)
                    ? Flow.Interview.createInterview('', flownames[0].ApiName, new Map<String,Object>{ 'recordIdVal' => recordId })
                    : Flow.Interview.createInterview(flownames[0].NamespacePrefix, flownames[0].ApiName, new Map<String,Object>{ 'recordIdVal' => recordId });
                myFlow.start();
                String data = (String) myFlow.getVariableValue('genericData');
                if (!String.isEmpty(data)) {
                    replaceData.putAll((Map<String, Object>) JSON.deserializeUntyped(data));
                }
            }
        }
        return replaceData;
    }

    /**
    * @description The sections of ONE record ready to print, for generation without the browser (Flow action, API, chained Queueable):
    *              what the Generate PDF screen shows. Values of the template's class and flow, translations, embedded tables and merge
    *              fields are applied, and a section whose visibility rule is not met for the record is left out.
    */
    public static List<Document_Template_Section__c> getTemplateSectionsForRecord(Id templateId, Id recordId) {
        String objectApiName = recordId.getSObjectType().getDescribe().getName();
        List<Document_Template_Section__c> sections = [SELECT Id, Name, Section_Content__c, Section_Details__c, Type__c, New_Page__c, Sequence__c, Section_Visibility_Rule__c FROM Document_Template_Section__c WHERE Document_Template__c = :templateId WITH SECURITY_ENFORCED ORDER BY Sequence__c ASC];
        Map<Id, String> ruleOfSection = new Map<Id, String>();
        Set<Id> ruleIds = new Set<Id>();
        for (Document_Template_Section__c section : sections) {
            if (section.Section_Visibility_Rule__c != null) { ruleOfSection.put(section.Id, section.Section_Visibility_Rule__c); ruleIds.add(section.Section_Visibility_Rule__c); }
        }
        Map<Id, Rule__c> rules = new Map<Id, Rule__c>([SELECT Id, Rule_Expression__c, (SELECT Name, Condition_Field__c, Operator__c, Value__c FROM Rule_Conditions__r) FROM Rule__c WHERE Id IN :ruleIds WITH SECURITY_ENFORCED]);
        Map<String, Object> record = new Map<String, Object>();
        if (!ruleIds.isEmpty()) {
            String fields = String.join(new List<String>(Schema.getGlobalDescribe().get(objectApiName).getDescribe().fields.getMap().keySet()), ', ');
            List<SObject> records = Database.query('SELECT ' + fields + ' FROM ' + String.escapeSingleQuotes(objectApiName) + ' WHERE Id = :recordId');
            if (!records.isEmpty()) { record = (Map<String, Object>) JSON.deserializeUntyped(JSON.serialize(records[0])); }
        }

        List<Document_Template_Section__c> merged = MergeFieldsClass.mergefieldsMethod(sections, recordId, runTemplateProcess(templateId, recordId));
        List<Document_Template_Section__c> visible = new List<Document_Template_Section__c>();
        for (Document_Template_Section__c section : merged) {
            Rule__c rule = rules.get(ruleOfSection.get(section.Id));
            if (rule == null || SectionVisibility.isVisible(rule.Rule_Expression__c, rule.Rule_Conditions__r, record)) { visible.add(section); }
        }
        return visible;
    }

    @AuraEnabled
    public static Map<String,Object> getTemplateSections(ID templateId, String recordId, String objectApiName){ 
        try{
            Map<String,Object> templatecontentsData=new Map<String,Object>();
            List<Document_Template_Section__c> selectedTemplateContents=[select id,name,Section_Content__c,Section_Details__c, Type__c, New_Page__c, Sequence__c, Section_Visibility_Rule__c from Document_Template_Section__c where Document_Template__c=:templateId WITH SECURITY_ENFORCED ORDER BY Sequence__c ASC];
            //code added by Tanmayee and Bhavya
            List<Id> sectionVisibilityId = new List<Id>();
            for(Document_Template_Section__c sec:selectedTemplateContents){
                sectionVisibilityId.add(sec.Section_Visibility_Rule__c);
            }
            List<Rule__c> rules = [select Id, Name, Evaluation_Object__c,External_Id__c, Rule_Description__c, Rule_Expression__c, Rule_Service__c,Rule_Type__c, Service__c,(Select Id,Rule__c,Name,ConditionIndex__c,Condition_Field__c,DataType__c,Evaluation_Object__c,Is_Cart_Item_Condition__c,Operator__c,Value__c from Rule_Conditions__r)  from Rule__c WHERE Id IN: sectionVisibilityId];
            String queryString = 'SELECT ';
            Map<String, Schema.SObjectField> fieldMap = Schema.getGlobalDescribe().get(objectApiName).getDescribe().fields.getMap();
            for (String fieldName : fieldMap.keySet()) {
                queryString += fieldName + ', ';
            }
            queryString = queryString.removeEnd(', ') + ' FROM ' + objectApiName + ' WHERE Id = :recordId';
            List<sObject> records = Database.query(queryString);
            templatecontentsData.put('Rules',rules);            
            templatecontentsData.put('record',records);
            //Code added by Tanmayee and Bhavya ends here
            List<Document_Template__c> templateData=[SELECT ClassId__c,FlowId__c FROM Document_Template__c WHERE id=:templateId WITH SECURITY_ENFORCED];
            Map<String,Object> replaceData = runTemplateProcess(templateId, recordId);
            Id docid;
            List<Document__c> doclist=new List<Document__c>();
            Document__c doc= new Document__c();
            doc.Document_Template__c=templateId;
            if(!string.isEmpty(templateData[0].FlowId__c) || !string.isEmpty(templateData[0].ClassId__c)){
                // Only a copy for reference: when the values do not fit in the field the document must still be created.
                String tokenCopy = JSON.serialize(replaceData);
                doc.Token_Data__c = tokenCopy.length() <= 131072 ? tokenCopy : JSON.serialize(new Map<String,Object>{ 'truncated' => true, 'size' => tokenCopy.length(), 'keys' => replaceData.keySet() });
            }

            Savepoint sp = Database.setSavepoint();
            Database.SaveResult result = Database.insert(doc, false);
            if (result.isSuccess()) {
                docid= result.getId();
            } else {
                for (Database.Error error : result.getErrors()) {
                    LogHandler.createLog((Id) null,'DisplayPDFController.getTemplateSections()','Template Id- '+templateId+' '+'Database Error while saving the result --> ',String.valueof(error),'Exception');
                }
            }
            selectedTemplateContents = MergeFieldsClass.mergefieldsMethod(selectedTemplateContents,recordId,replaceData);
            templatecontentsData.put('selectedTemplateContents',selectedTemplateContents);            
            templatecontentsData.put('documentId',docid);
            return templatecontentsData;
        } catch (Exception ex) {
            LogHandler.createLog((Id) null,'DisplayPDFController.getTemplateSections()','templateId ->  '+templateId+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            return null;
        }  
    }
        //To fetch the template sections and the rules related to the template sections
    @AuraEnabled
    public static Map<String,Object> getSectionConditions(Id templateId,String recordId,String objectApiName){
        Map<String,Object> sectionsMap = new Map<String,Object>();
        List<Document_Template_Section__c> selectedTemplateContents=[select id,Section_Content__c, Type__c, New_Page__c, Sequence__c,Section_Visibility_Rule__c from Document_Template_Section__c where Document_Template__c=:templateId WITH SECURITY_ENFORCED ORDER BY Sequence__c ASC];
        List<Id> sectionVisibilityId = new List<Id>();
        for(Document_Template_Section__c sec:selectedTemplateContents){
            sectionVisibilityId.add(sec.Section_Visibility_Rule__c);
        }
        List<Rule__c> rules = [select Id, Name, Evaluation_Object__c,External_Id__c, Rule_Description__c,Rule_Expression__c, DxCPQ__Rule_Service__c, DxCPQ__Rule_Type__c, DxCPQ__Service__c,(Select Id,DxCPQ__Rule__c,Name,DxCPQ__ConditionIndex__c,DxCPQ__Condition_Field__c,DxCPQ__DataType__c,DxCPQ__Evaluation_Object__c,DxCPQ__Is_Cart_Item_Condition__c,DxCPQ__Operator__c,DxCPQ__Value__c from DxCPQ__Rule_Conditions__r)  from DxCPQ__Rule__c WHERE Id IN: sectionVisibilityId];
        String queryString = 'SELECT ';
        Map<String, Schema.SObjectField> fieldMap = Schema.getGlobalDescribe().get(objectApiName).getDescribe().fields.getMap();
        for (String fieldName : fieldMap.keySet()) {
            queryString += fieldName + ', ';
        }
        queryString = queryString.removeEnd(', ') + ' FROM ' + objectApiName + ' WHERE Id = :recordId';
        List<sObject> records = Database.query(queryString);
        sectionsMap.put('TempSections',selectedTemplateContents);
        sectionsMap.put('Rules',rules); 
        sectionsMap.put('record',records);
        return sectionsMap;
    }
    //getting the template sections for the Multiple recordIds
    @AuraEnabled
    public static List<Document_Template_Section__c> getTemplateSectionsMulRecords(ID templateId, List<String> recordIdLst, String objectApiName){ 
        try{
            if (recordIdLst != null && recordIdLst.size() == 1) {
                return getTemplateSectionsForRecord(templateId, (Id) recordIdLst[0]);
            }
            List<Document_Template_Section__c> selectedTemplateContents=[select id,Name,Section_Content__c,Section_Details__c, Type__c, New_Page__c, Sequence__c from Document_Template_Section__c where Document_Template__c=:templateId WITH SECURITY_ENFORCED ORDER BY Sequence__c ASC];
            selectedTemplateContents = MergeFieldsClass.mergefieldsMethodMultiple(selectedTemplateContents,recordIdLst);
            return selectedTemplateContents;
        } catch (Exception ex) {
            LogHandler.createLog((Id) null,'DisplayPDFController.getTemplateSections()','templateId ->  '+templateId+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            throw new AuraHandledException(ex.getMessage());
        }  
    }
    
    //getting the template sections for the Multiple recordIds with multiple PDFs
    @AuraEnabled
    public static Map<Id,List<Document_Template_Section__c>> getTemplateSectionsMulRecordsPDFs(ID templateId, List<String> recordIdLst, String objectApiName){ 
        try{
            Map<Id,List<Document_Template_Section__c>> docsTempLstMap = new Map<Id,List<Document_Template_Section__c>>();
            List<Document_Template_Section__c> selectedTemplateContents=[select id,Name,Section_Content__c,Section_Details__c, Type__c, New_Page__c, Sequence__c from Document_Template_Section__c where Document_Template__c=:templateId WITH SECURITY_ENFORCED ORDER BY Sequence__c ASC];
            docsTempLstMap = MergeFieldsClass.mergefieldsMethodMultiplePdf(selectedTemplateContents,recordIdLst);
            return docsTempLstMap;
        } catch (Exception ex) {
            LogHandler.createLog((Id) null,'DisplayPDFController.getTemplateSections()','templateId ->  '+templateId+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            throw new AuraHandledException(ex.getMessage());
        }  
    }
        
    /**
     * @description    Retrieves the PDF mode based on the provided wrapper data
     * @param          wrapperdata Map containing wrapper data with key-value pairs
     * @return         String PDF mode retrieved from the wrapper data
     */
    @AuraEnabled
    public static string pdfMode(Map<String,String> wrapperdata){
        try {
            String pageSize = wrapperdata.get('pdfModes1');
            DisplayPDFController.setName();
            return pageSize;
        } catch(Exception ex) {
            LogHandler.createLog((Id) null,'DisplayPDFController.pdfMode()','Wrapper data - '+wrapperdata+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            throw new AuraHandledException(ex.getMessage());
        }
    }
    
    /**
     * @description    Retrieves a string containing the page size
     * @return         String A string containing the page size
     */
    @AuraEnabled
    public static string setName() {
        try {
            String pageSize = 'pageSize'; 
            return 'pageSize' + pageSize;
        } catch(Exception ex) {
            throw new AuraHandledException(ex.getMessage());
        }
    }
    
    /**
     * @description    Retrieves the object name associated with a PDF by its ID
     * @param          id  String ID of the PDF
     * @return         String Object name associated with the PDF
     */
    @AuraEnabled
    public static string pdfObjectName(string id){
        try {
            return 'ObjectName is Returned';
        } catch(Exception ex) {
            throw new AuraHandledException(ex.getMessage());
        }
    }
    
    /**
     * @description    Property to store PDF modes 
     */
    @AuraEnabled
    public String pdfModes1 { get; set; }
    
    /**
     * @description Custom exception class used for handling exceptions in SafeClass.
     */    
    public class SafeClassException extends Exception{}
    
    /**
     * @description Wrapper class for header and footer values
     */
    public class HeaderFooterWrapper {

		/**
         * @description Represents a value associated with a header or footer section.
         */
        public String value { get; set; } 
        
        /**
         * @description Represents the index variable associated with a header or footer section.
         */
        public String indexvar { get; set; } 
        
        /**
         * @description Constructor for the HeaderFooterWrapper class.
         * @param value The value associated with a header or footer section.
         * @param indexvar The index variable associated with a header or footer section.
         */
        public HeaderFooterWrapper(String value, String indexvar) {
            this.value = value;
            this.indexvar = indexvar;
        }
    }
     
    /**
     * @description    Saves content versions (text or image) to Salesforce as ContentVersion records
     * @param          title           Title of the content version
     * @param          base64DataList List of maps containing base64-encoded data and record types (text or image)
     * @param          templateId      Id of the document template where the content versions should be associated
     * @return         List<Map<String, String>> List of maps containing saved record types and their corresponding Ids
     */
    @AuraEnabled(cacheable=false)
    public static List<Map<String, String>> saveContentVersion(String title, List<Map<String, String>> base64DataList, String templateId, Boolean wtImage) {
        try {
            
            List<ContentVersion> contentVersionsToInsert = new List<ContentVersion>(); 
            List<Map<String, String>> savedIds = new List<Map<String, String>>();
            List<Id> contentVersionIdsToDelete = new List<Id>();
            if(wtImage){
                for (ContentVersion cv : [SELECT Id, ContentDocumentId  FROM ContentVersion WHERE FirstPublishLocationId = :templateId  WITH USER_MODE]) {
                    contentVersionIdsToDelete.add(cv.ContentDocumentId);
                }
            } else {
                for (ContentVersion cv : [SELECT Id, ContentDocumentId  FROM ContentVersion WHERE FirstPublishLocationId = :templateId and Title != 'OriginalImg' WITH USER_MODE]) {
                    contentVersionIdsToDelete.add(cv.ContentDocumentId);
                } 
            }
            
            List<Id> contentDocumentIdsToDelete = new List<Id>();
            List<ContentDocument> cdlst = [SELECT Id FROM ContentDocument WHERE Id IN :contentVersionIdsToDelete WITH USER_MODE];
            if (!cdlst.isEmpty()) {
                delete cdlst;
            }
            
            for(Map<String, String> dataUrl : base64DataList) {
                String recordType = dataUrl.keySet().iterator().next();
                String data = dataUrl.get(recordType);
                if(recordType.equalsIgnoreCase('Text') || recordType.equalsIgnoreCase('Image') || recordType.equalsIgnoreCase('OriginalImg')) {
                    ContentVersion contentVersion = new ContentVersion(
                        Title = dataUrl.get('title'),
                        VersionData = EncodingUtil.base64Decode(data),
                        PathOnClient = title + '.png',
                        FirstPublishLocationId = templateId
                    );
                    
                    contentVersionsToInsert.add(contentVersion);
                }
            }
            if (Schema.sObjectType.ContentVersion.isCreateable()) {
                insert contentVersionsToInsert;
                for(ContentVersion contentVersion : contentVersionsToInsert) {
                    Map<String, String> savedId = new Map<String, String>();
                    savedId.put(contentVersion.Title, contentVersion.Id);
                    savedIds.add(savedId);
                }
                return savedIds;
            }else{
                LogHandler.createLog((Id) null,'DisplayPDFController.saveContentVersion()','Insufficient permissions to create ContentVersion records. ','Insufficient permissions to create ContentVersion records.', 'Insufficient permissions');
                return null;
            }        
       
    } catch(Exception ex) {
        LogHandler.createLog((Id) null,'DisplayPDFController.saveContentVersion()','Failed to create the Contentversion records '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Failed to create the Contentversion records');  
        return null;
            }
    }
    
   /**
     * @description   					Retrieves data of a document template by its ID
     * @param 			templateId 		String ID of the document template
     * @return           				Document_Template__c
     */
    @AuraEnabled
    public static Document_Template__c getDocumentTemplateData(String templateId) {
        try {
            Document_Template__c dtData = [SELECT Id, Name,Watermark_Data__c FROM Document_Template__c  
                                           WHERE Id = :templateId WITH USER_MODE LIMIT 1];
            return dtData;
        } catch(Exception ex) {
            LogHandler.createLog((Id) null,'DisplayPDFController.getDocumentTemplateData()','Template Id- '+templateId+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            return null;
        }
    }
    
    public static String sanitizeCss(String cssString) {
        cssString = cssString.replaceAll('\\s+', ' ');
        cssString = cssString.replaceAll('[\\n\\r]+', '');
        return cssString.trim();
    }
    
    // Smallest left and right padding (px) of a header or footer cell. Without it the text touches the page edge and the PDF engine lays the cell out wrongly.
    public static final Integer MIN_SIDE_PADDING_PX = 10;

    // Raises padding-left / padding-right given in px to the minimum, and adds them when the cell has neither them nor a "padding:" shorthand
    // (the shorthand is left as the author wrote it). Other units (em, %) and larger values are not touched.
    public static String ensureMinimumSidePadding(String css) {
        if (css == null) {
            return null;
        }
        for (String side : new List<String>{ 'left', 'right' }) {
            Matcher found = Pattern.compile('(?i)(padding-' + side + '\\s*:\\s*)(-?\\d+(?:\\.\\d+)?)(px)').matcher(css);
            Boolean present = false;
            String rebuilt = '';
            Integer copiedUpTo = 0;
            while (found.find()) {
                present = true;
                if (Decimal.valueOf(found.group(2)) < MIN_SIDE_PADDING_PX) {
                    rebuilt += css.substring(copiedUpTo, found.start(2)) + MIN_SIDE_PADDING_PX;
                    copiedUpTo = found.end(2);
                }
            }
            if (present) {
                css = rebuilt + css.substring(copiedUpTo);
            } else if (!Pattern.compile('(?i)(^|[\\s;{])padding(-' + side + ')?\\s*:').matcher(css).find() && css.lastIndexOf('}') >= 0) {
                Integer close = css.lastIndexOf('}');
                css = css.substring(0, close) + ' padding-' + side + ': ' + MIN_SIDE_PADDING_PX + 'px; ' + css.substring(close);
            }
        }
        return css;
    }

    private static Boolean isHeaderOrFooterStyle(String key) {
        return key != null && (key.startsWith('header_') || key.startsWith('first_header_') || key.startsWith('footer_'));
    }

    // Saved page settings give every header and footer cell "width: 100%". The side padding then comes on top of the full column, so the cell is
    // wider than its column and right-aligned text slides off the page. Without it the cell takes the column width including its padding.
    private static String removeFullWidth(String css) {
        return css == null ? null : css.replaceAll('(?i)([;{]\\s*)width\\s*:\\s*100%\\s*;?', '$1');
    }

    // Left and right margins of a header (footer) belong to the band as a whole. Between two columns they are turned into padding: the text stays
    // where it is, and the line and background of the band are not broken by a gap.
    @TestVisible
    private static void joinBandColumns(Map<String, String> styles, String band, Integer count) {
        if (count == null || count < 2) {
            return;
        }
        List<String> columns = new List<String>{ 'left', 'center', 'right' };
        Integer used = Math.min(count, 3);
        for (String key : new List<String>(styles.keySet())) {
            String css = styles.get(key);
            for (Integer i = 0; css != null && i < used; i++) {
                if (!Pattern.compile('^div\\.' + band + '_' + columns[i] + '\\s*\\{').matcher(css).find()) {
                    continue;
                }
                if (i > 0) {
                    css = marginToPadding(css, 'left');
                }
                if (i < used - 1) {
                    css = marginToPadding(css, 'right');
                }
                styles.put(key, css);
                break;
            }
        }
    }

    private static String marginToPadding(String css, String side) {
        Matcher margin = Pattern.compile('(?i)[;{]\\s*margin-' + side + '\\s*:\\s*(\\d+(?:\\.\\d+)?)px').matcher(css);
        if (!margin.find() || Decimal.valueOf(margin.group(1)) == 0) {
            return css;
        }
        Decimal width = Decimal.valueOf(margin.group(1));
        String moved = css.substring(0, margin.start(1)) + '0' + css.substring(margin.end(1));
        Matcher padding = Pattern.compile('(?i)[;{]\\s*padding-' + side + '\\s*:\\s*(\\d+(?:\\.\\d+)?)px').matcher(moved);
        if (!padding.find()) {
            return css; // a "padding:" shorthand written by hand: leave the cell as it is
        }
        return moved.substring(0, padding.start(1)) + (Decimal.valueOf(padding.group(1)) + width).toPlainString() + moved.substring(padding.end(1));
    }

    public static Map<String, String> getSanitizedHeaderJSON(Map<String, String> headerProperties) {
        Map<String, String> sanitizedHeaderJSON = new Map<String, String>();
        for (String key : headerProperties.keySet()) {
            String css = sanitizeCss(headerProperties.get(key));
            sanitizedHeaderJSON.put(key, isHeaderOrFooterStyle(key) ? ensureMinimumSidePadding(removeFullWidth(css)) : css);
        }
        return sanitizedHeaderJSON;
    }

    /**
     * @description Returns the header display mode ('all', 'first', or 'notFirst') from a header section JSON string.
     *              Missing, null, malformed, or unrecognized values default to 'all'.
     * @param headerSectionJson JSON string stored in the Header section's Section_Content__c.
     * @return String 'all', 'first', or 'notFirst'
     */
    public static String headerMode(String headerSectionJson) {
        if (String.isBlank(headerSectionJson)) {
            return 'all';
        }
        try {
            Object parsed = JSON.deserializeUntyped(headerSectionJson);
            if (parsed instanceof Map<String, Object>) {
                return headerModeFromMap((Map<String, Object>) parsed);
            }
        } catch (Exception ex) {
            // Bad JSON falls back to the default mode.
        }
        return 'all';
    }

    private static String headerModeFromMap(Map<String, Object> headerMap) {
        if (headerMap == null) {
            return 'all';
        }
        Object raw = headerMap.get('displayOn');
        if (raw == 'first' || raw == 'notFirst') {
            return (String) raw;
        }
        return 'all';
    }

    // Applies 'first' or 'notFirst' header suppression using the existing Visualforce page bindings.
    private void applyHeaderMode(String mode, String marginTop, String normalHeight) {
        String topMargin = String.isBlank(marginTop) ? '0px' : marginTop;
        if (mode == 'first') {
            // Without a unique first-page header, @page :first inherits element(header_*) from @page;
            // point page 1 at first_header_* with the normal styles and height before clearing normal rules.
            if (headerfirstsectionsCount == null && headersectionsCount != null) {
                headerfirstsectionsCount = headersectionsCount;
                headerFirstRelative = 'position:relative; width:100%;overflow:hidden;height:' + normalHeight + ';';
                headerFirstAbsolute = 'position:absolute; width:100%;overflow:hidden;height:' + normalHeight + ';';
                marginFirstHeightValue = normalHeight;
                copyNormalHeaderStylesToFirstPage();
            }
            leftheadertext = '';
            centerheadertext = '';
            rightheadertext = '';
            headerRelative = 'position:relative; width:100%;overflow:hidden;height:0px;';
            headerAbsolute = 'position:absolute; width:100%;overflow:hidden;height:0px;';
            marginHeightValue = topMargin;
            clearHeaderRules('header_');
        } else if (mode == 'notFirst') {
            // Ensure @page :first overrides @top-* with empty first_header_* instead of inheriting normal header_*.
            if (headerfirstsectionsCount == null && headersectionsCount != null) {
                headerfirstsectionsCount = headersectionsCount;
            }
            leftfirstheadertext = '';
            centerfirstheadertext = '';
            rightfirstheadertext = '';
            headerFirstRelative = 'position:relative; width:100%;overflow:hidden;height:0px;';
            headerFirstAbsolute = 'position:absolute; width:100%;overflow:hidden;height:0px;';
            marginFirstHeightValue = topMargin;
            clearHeaderRules('first_header_');
        }
    }

    private void copyNormalHeaderStylesToFirstPage() {
        for (String suffix : new List<String>{ 'left', 'center', 'right', 'left_landscape', 'center_landscape', 'right_landscape' }) {
            String normalKey = 'header_' + suffix;
            String firstKey = 'first_header_' + suffix;
            String css = styleList.get(normalKey);
            if (css != null) {
                styleList.put(firstKey, css.replace('div.header_', 'div.first_header_').replace('running(header_', 'running(first_header_'));
            }
            String sanitizedCss = sanitizedHeaderJSON.get(normalKey);
            if (sanitizedCss != null) {
                sanitizedHeaderJSON.put(firstKey, sanitizedCss.replace('div.header_', 'div.first_header_').replace('running(header_', 'running(first_header_'));
            }
        }
    }

    private void clearHeaderRules(String prefix) {
        for (String side : new List<String>{ 'left', 'center', 'right' }) {
            String name = prefix + side;
            String minimal = 'div.' + name + ' { position: running(' + name + '); }';
            styleList.put(name, minimal);
            styleList.put(name + '_landscape', minimal);
            sanitizedHeaderJSON.put(name, minimal);
            sanitizedHeaderJSON.put(name + '_landscape', minimal);
        }
    }

    private static final Decimal PX_TO_MM = 25.4 / 96.0;
    private static final Pattern PADDING_LEFT_PX_PATTERN = Pattern.compile('(?i)(?:^|[\\s;{])padding-left\\s*:\\s*(-?\\d+(?:\\.\\d+)?)px');

    private static Decimal parseLeftPaddingPx(String css) {
        if (String.isBlank(css)) {
            return 0;
        }
        Matcher m = PADDING_LEFT_PX_PATTERN.matcher(css);
        Decimal px = null;
        while (m.find()) {
            px = Decimal.valueOf(m.group(1));
        }
        if (px == null) {
            return 0;
        }
        return px < MIN_SIDE_PADDING_PX ? MIN_SIDE_PADDING_PX : px;
    }

    // Appends header or footer pins as absolutely positioned elements inside the cell under each pin's xMm,
    // compensating for the cell's effective left padding (in mm) so printed x aligns with sheet-left xMm.
    private static void appendBandPins(List<String> cellTexts, Integer count, List<Object> pins, List<String> cellStyles) {
        Integer cellCount = count == null ? 0 : Math.min(count, 3);
        if (cellCount <= 0 || pins == null || pins.isEmpty()) {
            return;
        }
        Decimal cellWidthMm = 210.0 / cellCount;
        for (Object obj : pins) {
            if (!(obj instanceof Map<String, Object>)) { continue; }
            Map<String, Object> pin = (Map<String, Object>) obj;
            Decimal xMm = pin.get('xMm') == null ? 0 : Decimal.valueOf(String.valueOf(pin.get('xMm')));
            Decimal yMm = pin.get('yMm') == null ? 0 : Decimal.valueOf(String.valueOf(pin.get('yMm')));
            Integer widthMm = pin.get('widthMm') == null ? 50 : Decimal.valueOf(String.valueOf(pin.get('widthMm'))).intValue();
            Integer heightMm = (pin.get('heightMm') == null || String.isBlank(String.valueOf(pin.get('heightMm'))))
                ? null
                : Decimal.valueOf(String.valueOf(pin.get('heightMm'))).intValue();
            Integer cellIndex = Math.min(cellCount - 1, Math.max(0, (Integer) Math.floor(xMm / cellWidthMm)));
            Decimal padPx = (cellStyles != null && cellIndex < cellStyles.size())
                ? parseLeftPaddingPx(cellStyles[cellIndex])
                : 0;
            Decimal padMm = padPx * PX_TO_MM;
            Decimal rawLeftMm = xMm - (cellIndex * cellWidthMm) - padMm;
            Decimal clampedLeftMm = rawLeftMm < -padMm ? -padMm : rawLeftMm;
            Decimal leftMm = clampedLeftMm.setScale(2, RoundingMode.HALF_UP);

            String imageId = (String) pin.get('imageId');
            String text = (String) pin.get('text');
            String innerBody = '';
            if (String.isNotBlank(imageId)) {
                String heightStyle = heightMm == null ? 'auto' : heightMm + 'mm';
                innerBody += '<img src="/sfc/servlet.shepherd/version/download/' + imageId + '" style="width:' + widthMm + 'mm; height:' + heightStyle + ';">';
            }
            if (String.isNotBlank(text) || String.isBlank(imageId)) {
                if (String.isNotBlank(innerBody)) {
                    innerBody += '<br/>';
                }
                innerBody += String.valueOf(text == null ? '' : text).escapeHtml4().replace('\r', '').replace('\n', '<br/>');
            }
            String pinHtml = '<div style="position:absolute; left:' + formatMm(leftMm) + 'mm; top:' + formatMm(yMm) + 'mm; width:' + widthMm + 'mm;">'
                + innerBody + '</div>';
            String existing = cellTexts[cellIndex] == null ? '' : cellTexts[cellIndex];
            cellTexts[cellIndex] = existing + pinHtml;
        }
    }

    private static final Set<String> VALID_PAGE_SIZES = new Set<String>{
        'A3', 'A4', 'A5', 'B4', 'B5', 'Letter', 'Legal', 'Ledger'
    };

    /**
     * @description Resolves the effective PDF page size and orientation from explicit page parameters,
     *              falling back to the template's saved pageSetup JSON, and then to A4 Portrait.
     * @param paramSize Explicit page size parameter (blank means use template setting).
     * @param paramOrientation Explicit orientation parameter (blank means use template setting).
     * @param templatePropertiesJson Template PDF_Page_Properties__c JSON string.
     * @return Map with keys 'size' and 'orientation', validated against the supported presets.
     */
    public static Map<String, String> resolvePageSetup(String paramSize, String paramOrientation, String templatePropertiesJson) {
        String templateSize;
        String templateOrientation;
        if (String.isNotBlank(templatePropertiesJson)) {
            try {
                Object parsed = JSON.deserializeUntyped(templatePropertiesJson);
                if (parsed instanceof Map<String, Object>) {
                    Object rawSetup = ((Map<String, Object>) parsed).get('pageSetup');
                    if (rawSetup instanceof Map<String, Object>) {
                        Map<String, Object> setupMap = (Map<String, Object>) rawSetup;
                        if (setupMap.get('size') != null) {
                            templateSize = String.valueOf(setupMap.get('size'));
                        }
                        if (setupMap.get('orientation') != null) {
                            templateOrientation = String.valueOf(setupMap.get('orientation'));
                        }
                    }
                }
            } catch (Exception ex) {
                // Malformed JSON falls back to A4 Portrait.
            }
        }
        String rawSize = String.isNotBlank(paramSize) ? paramSize : templateSize;
        String resolvedSize = (rawSize != null && VALID_PAGE_SIZES.contains(rawSize)) ? rawSize : 'A4';
        String rawOrientation = String.isNotBlank(paramOrientation) ? paramOrientation : templateOrientation;
        String resolvedOrientation = rawOrientation == 'Landscape' ? 'Landscape' : 'Portrait';
        return new Map<String, String>{
            'size' => resolvedSize,
            'orientation' => resolvedOrientation
        };
    }

    /**
     * @description Builds the CSS @page `size` property value from a logical page size and orientation.
     *              The Visualforce PDF engine does not recognize the `B5` keyword (falling back to A4 portrait),
     *              so B5 is emitted as explicit CSS Paged Media millimeter lengths while all other sizes keep
     *              the standard `<size> <orientation>` string.
     * @param size Logical page size (e.g., 'A4', 'B5', 'Letter').
     * @param orientation Page orientation ('Portrait' or 'Landscape').
     * @return CSS `size` value suitable for `@page { size: ...; }`.
     */
    public static String pageSizeCss(String size, String orientation) {
        if (size == 'B5') {
            return orientation == 'Landscape' ? '250mm 176mm' : '176mm 250mm';
        }
        return size + ' ' + orientation;
    }

    private static String formatMm(Decimal val) {
        Decimal stripped = val.stripTrailingZeros();
        return stripped.scale() <= 0 ? String.valueOf(stripped.longValue()) : stripped.toPlainString();
    }
}