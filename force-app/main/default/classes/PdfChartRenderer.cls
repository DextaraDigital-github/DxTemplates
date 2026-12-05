public with sharing class PdfChartRenderer {
    public class Point {
        public String category;
        public Map<String, Decimal> values;

        public Point(String category, Map<String, Decimal> values) {
            this.category = category;
            this.values = values == null ? new Map<String, Decimal>() : values;
        }
    }

    public static String render(Map<String, Object> spec, List<Point> points, Boolean pageBreak) {
        if (spec == null || points == null || points.isEmpty()) { return ''; }
        List<Object> rawSeries = spec.get('series') instanceof List<Object> ? (List<Object>) spec.get('series') : new List<Object>();
        List<Map<String, String>> series = new List<Map<String, String>>();
        for (Object raw : rawSeries) {
            if (!(raw instanceof Map<String, Object>)) { continue; }
            Map<String, Object> item = (Map<String, Object>) raw;
            String field = item.get('field') == null ? '' : String.valueOf(item.get('field'));
            if (String.isBlank(field)) { continue; }
            String label = item.get('label') == null ? field : String.valueOf(item.get('label'));
            String color = item.get('color') == null ? '#007CBA' : String.valueOf(item.get('color'));
            if (!Pattern.matches('#(?i)[0-9a-f]{6}', color)) { color = '#007CBA'; }
            series.add(new Map<String, String>{ 'field' => field, 'label' => label, 'color' => color });
        }
        if (series.isEmpty()) { return ''; }

        String chartType = spec.get('type') == null ? 'verticalBar' : String.valueOf(spec.get('type'));
        if (!new Set<String>{ 'verticalBar', 'horizontalBar', 'stackedBar' }.contains(chartType)) { return ''; }
        Boolean showValues = spec.get('showValueLabels') == null || Boolean.valueOf(String.valueOf(spec.get('showValueLabels')));
        Boolean showLegend = spec.get('showLegend') == null || Boolean.valueOf(String.valueOf(spec.get('showLegend')));
        String title = spec.get('title') == null ? 'Chart' : String.valueOf(spec.get('title'));
        Decimal maximum = 0;
        for (Point point : points) {
            Decimal stackedTotal = 0;
            for (Map<String, String> item : series) {
                Decimal value = point.values.get(item.get('field'));
                value = value == null ? 0 : value;
                if (chartType == 'stackedBar') { stackedTotal += value.abs(); }
                else if (value.abs() > maximum) { maximum = value.abs(); }
            }
            if (chartType == 'stackedBar' && stackedTotal > maximum) { maximum = stackedTotal; }
        }

        String result = '<div';
        if (pageBreak == true) { result += ' style="page-break-before:always"'; }
        result += '><table width="100%" border="0" cellpadding="3" cellspacing="0"><tbody>';
        result += '<tr><td colspan="' + String.valueOf(points.size() + 1) + '" align="center"><b>' + escapeText(title) + '</b></td></tr>';
        if (chartType == 'horizontalBar') {
            for (Point point : points) {
                for (Map<String, String> item : series) {
                    Decimal value = point.values.get(item.get('field'));
                    value = value == null ? 0 : value;
                    Integer width = maximum == 0 ? 0 : Integer.valueOf(String.valueOf(Math.round(value.abs() * 100 / maximum)));
                    result += '<tr><td width="20%">' + escapeText(point.category) + '</td>';
                    if (showLegend && series.size() > 1) { result += '<td width="15%">' + escapeText(item.get('label')) + '</td>'; }
                    result += '<td width="65%"><table width="100%" border="0" cellpadding="0" cellspacing="0"><tbody><tr>';
                    result += '<td width="' + String.valueOf(width) + '%" bgcolor="' + item.get('color') + '" style="background-color:' + item.get('color') + ';height:18px">&nbsp;</td>';
                    result += '<td>' + (showValues ? escapeText(String.valueOf(value)) : '') + '</td></tr></tbody></table></td></tr>';
                }
            }
        } else {
            result += '<tr>';
            for (Point point : points) {
                result += '<td width="' + String.valueOf(Math.max(1, 100 / points.size())) + '%" valign="bottom" align="center">';
                result += '<table width="100%" height="210" border="0" cellpadding="1" cellspacing="1"><tbody><tr>';
                if (chartType == 'stackedBar') {
                    result += '<td valign="bottom" align="center"><table width="50%" border="0" cellpadding="0" cellspacing="0"><tbody>';
                    for (Map<String, String> item : series) {
                        Decimal value = point.values.get(item.get('field'));
                        value = value == null ? 0 : value;
                        Decimal denominator = maximum;
                        Integer height = denominator == 0 ? 0 : Integer.valueOf(String.valueOf(Math.round(value.abs() * 180 / denominator)));
                        result += '<tr><td height="' + String.valueOf(height) + '" bgcolor="' + item.get('color') + '" style="height:' + String.valueOf(height) + 'px;background-color:' + item.get('color') + '">';
                        if (showValues && height >= 16) { result += '<font color="#ffffff">' + escapeText(String.valueOf(value)) + '</font>'; }
                        result += '&nbsp;</td></tr>';
                    }
                    result += '</tbody></table></td>';
                } else {
                    for (Map<String, String> item : series) {
                        Decimal value = point.values.get(item.get('field'));
                        value = value == null ? 0 : value;
                        Integer height = maximum == 0 ? 0 : Integer.valueOf(String.valueOf(Math.round(value.abs() * 180 / maximum)));
                        result += '<td valign="bottom" align="center"><table width="75%" border="0" cellpadding="0" cellspacing="0"><tbody><tr>';
                        result += '<td height="' + String.valueOf(height) + '" bgcolor="' + item.get('color') + '" style="height:' + String.valueOf(height) + 'px;background-color:' + item.get('color') + '">';
                        if (showValues && height >= 16) { result += '<font color="#ffffff">' + escapeText(String.valueOf(value)) + '</font>'; }
                        result += '&nbsp;</td></tr></tbody></table></td>';
                    }
                }
                result += '</tr>';
                if (showValues) {
                    result += '<tr><td colspan="' + String.valueOf(series.size()) + '" align="center">';
                    for (Map<String, String> item : series) {
                        Decimal value = point.values.get(item.get('field'));
                        result += escapeText(String.valueOf(value == null ? 0 : value)) + (series.size() > 1 ? ' ' : '');
                    }
                    result += '</td></tr>';
                }
                result += '<tr><td colspan="' + String.valueOf(series.size()) + '" align="center">' + escapeText(point.category) + '</td></tr>';
                result += '</tbody></table></td>';
            }
            result += '</tr>';
        }
        if (showLegend) {
            result += '<tr><td colspan="' + String.valueOf(points.size() + 1) + '" align="center">';
            for (Map<String, String> item : series) {
                result += '<table border="0" cellpadding="2" cellspacing="0" style="display:inline-table"><tbody><tr><td width="12" bgcolor="' + item.get('color') + '" style="background-color:' + item.get('color') + '">&nbsp;</td><td>' + escapeText(item.get('label')) + '</td></tr></tbody></table> ';
            }
            result += '</td></tr>';
        }
        return result + '</tbody></table></div>';
    }

    public static String escapeText(String value) {
        if (value == null) { return ''; }
        return value.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;').replace('\'', '&#39;');
    }
}
