/**
 * Turns the chart placeholders of a saved document into images, and removes those images once the PDF exists.
 * Drawing happens in its own transaction because a PDF only shows an image saved earlier.
 * Images are Attachments on the document record, written in system mode so users without file permissions can generate.
 */
public without sharing class PdfChartService {
    @TestVisible private static Integer chartsPerCall = 6;
    private static final String MARKER = 'data-dx-chart="';
    private static final String PREFIX = 'dx-chart-';

    public class Result {
        @AuraEnabled public Integer drawn = 0;
        @AuraEnabled public Integer failed = 0;
        @AuraEnabled public Integer remaining = 0;
    }

    /** Draws up to six pending charts of the document. Call again while remaining is above zero. */
    @AuraEnabled
    public static Result drawCharts(Id documentId) {
        Result result = new Result();
        // The running user must be able to read the document before anything is written to it.
        List<DxCPQ__Document__c> visible = [SELECT Id FROM DxCPQ__Document__c WHERE Id = :documentId WITH USER_MODE];
        if (visible.isEmpty()) {
            return result;
        }
        // Same records, same order as the PDF page reads: the body sits on the document itself or on its numbered parts.
        List<DxCPQ__Document__c> parts = new List<DxCPQ__Document__c>();
        String body = '';
        for (DxCPQ__Document__c part : [
            SELECT Id, DxCPQ__Document_Body__c
            FROM DxCPQ__Document__c
            WHERE Id = :documentId OR DxCPQ__External_Id__c = :String.valueOf(documentId)
            ORDER BY DxCPQ__Sequence__c
        ]) {
            if (part.DxCPQ__Document_Body__c != null) {
                parts.add(part);
                body += part.DxCPQ__Document_Body__c;
            }
        }

        List<String> pieces = new List<String>();
        List<Map<String, Object>> charts = new List<Map<String, Object>>();
        List<Attachment> images = new List<Attachment>();
        Integer copied = 0;
        Integer at = body.indexOf(MARKER);
        while (at >= 0 && charts.size() < chartsPerCall) {
            Integer start = body.lastIndexOf('<div', at);
            Integer finish = body.indexOf('</div>', at);
            if (start < copied || finish < 0) {
                break;
            }
            Integer valueStart = at + MARKER.length();
            String encoded = body.substring(valueStart, body.indexOf('"', valueStart));
            pieces.add(body.substring(copied, start));
            Map<String, Object> chart;
            try {
                chart = (Map<String, Object>) JSON.deserializeUntyped(EncodingUtil.urlDecode(encoded, 'UTF-8'));
                images.add(new Attachment(
                    Name = PREFIX + String.valueOf(images.size() + 1) + '.png',
                    ParentId = documentId,
                    ContentType = 'image/png',
                    Body = PdfChartRenderer.image(chart)
                ));
            } catch (Exception error) {
                chart = null;
                LogHandler.createLog((Id) null, 'PdfChartService.drawCharts()', 'documentId ' + documentId, error.getMessage(), 'Exception');
            }
            charts.add(chart);
            copied = finish + '</div>'.length();
            at = body.indexOf(MARKER, copied);
        }
        if (charts.isEmpty()) {
            return result;
        }
        insert images;

        String rebuilt = '';
        Integer image = 0;
        for (Integer i = 0; i < charts.size(); i++) {
            rebuilt += pieces[i];
            if (charts[i] == null) {
                rebuilt += PdfChartRenderer.unavailable();
                result.failed++;
            } else {
                rebuilt += PdfChartRenderer.imageBlock(charts[i], '/servlet/servlet.FileDownload?file=' + images[image++].Id);
                result.drawn++;
            }
        }
        rebuilt += body.substring(copied);
        result.remaining = rebuilt.countMatches(MARKER);

        Integer position = 0;
        for (DxCPQ__Document__c part : parts) {
            Integer stopAt = Math.min(rebuilt.length(), position + 100000);
            part.DxCPQ__Document_Body__c = rebuilt.substring(position, stopAt);
            position = stopAt;
        }
        while (position < rebuilt.length()) {
            Integer stopAt = Math.min(rebuilt.length(), position + 100000);
            parts.add(new DxCPQ__Document__c(
                DxCPQ__External_Id__c = documentId,
                DxCPQ__Sequence__c = parts.size(),
                DxCPQ__Document_Body__c = rebuilt.substring(position, stopAt)
            ));
            position = stopAt;
        }
        upsert parts;
        return result;
    }

    /** Deletes the temporary chart images of a document. Call after its PDF has been made. */
    public static void removeImages(Id documentId) {
        delete [SELECT Id FROM Attachment WHERE ParentId = :documentId AND Name LIKE :(PREFIX + '%')];
    }
}
