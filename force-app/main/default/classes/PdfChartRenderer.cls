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
        if (spec == null || points == null) { return ''; }
        if (points.isEmpty()) { return empty(spec); }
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
        Boolean round = chartType == 'pie' || chartType == 'donut';
        if (!round && !new Set<String>{ 'verticalBar', 'horizontalBar', 'stackedBar' }.contains(chartType)) { return ''; }
        points = arrange(spec, points, series[0].get('field'), round);
        if (points.isEmpty()) { return empty(spec); }
        if (round) { return placeholder(spec, points, series[0].get('field'), chartType, pageBreak); }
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

        String symbol = setting(spec, 'currencySymbol', '');
        Boolean legendRight = showLegend && setting(spec, 'legendPosition', '') == 'right';
        String tableWidth = setting(spec, 'size', '') == 'medium' ? '75%' : '100%';
        String result = '<table width="' + (legendRight ? '100%' : tableWidth) + '" align="center" border="0" cellpadding="3" cellspacing="0"><tbody>';
        result += '<tr><td colspan="' + String.valueOf(points.size() + 1) + '" align="center"><b style="font-size:13px">' + escapeText(title) + '</b>';
        String subtitle = setting(spec, 'subtitle', '');
        if (String.isNotBlank(subtitle)) { result += '<br/>' + escapeText(subtitle); }
        result += '</td></tr>';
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
                    result += '<td>' + (showValues ? escapeText(money(value, symbol)) : '') + '</td></tr></tbody></table></td></tr>';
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
                        if (showValues && height >= 16) { result += '<span style="color:' + textColor(item.get('color')) + '">' + escapeText(money(value, symbol)) + '</span>'; }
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
                        result += '&nbsp;</td></tr></tbody></table></td>';
                    }
                }
                result += '</tr>';
                if (showValues && chartType != 'stackedBar') {
                    result += '<tr><td colspan="' + String.valueOf(series.size()) + '" align="center">';
                    for (Map<String, String> item : series) {
                        Decimal value = point.values.get(item.get('field'));
                        result += escapeText(money(value == null ? 0 : value, symbol)) + (series.size() > 1 ? ' ' : '');
                    }
                    result += '</td></tr>';
                }
                result += '<tr><td colspan="' + String.valueOf(series.size()) + '" align="center">' + escapeText(point.category) + '</td></tr>';
                result += '</tbody></table></td>';
            }
            result += '</tr>';
        }
        List<String> keys = new List<String>();
        for (Map<String, String> item : series) {
            keys.add('<table border="0" cellpadding="2" cellspacing="0" style="display:inline-table"><tbody><tr><td width="12" bgcolor="' + item.get('color')
                + '" style="background-color:' + item.get('color') + '">&nbsp;</td><td>' + escapeText(item.get('label')) + '</td></tr></tbody></table>');
        }
        if (showLegend && !legendRight) {
            result += '<tr><td colspan="' + String.valueOf(points.size() + 1) + '" align="center">' + String.join(keys, ' ') + '</td></tr>';
        }
        String footer = setting(spec, 'footer', '');
        if (String.isNotBlank(footer)) {
            result += '<tr><td colspan="' + String.valueOf(points.size() + 1) + '" align="center">' + escapeText(footer) + '</td></tr>';
        }
        result += '</tbody></table>';
        if (legendRight) {
            result = '<table width="' + tableWidth + '" align="center" border="0" cellpadding="3" cellspacing="0"><tbody><tr><td width="80%">' + result
                + '</td><td width="20%" valign="middle">' + String.join(keys, '<br/>') + '</td></tr></tbody></table>';
        }
        return '<div style="page-break-inside:avoid;' + (pageBreak == true ? 'page-break-before:always;' : '') + '">' + plain(result) + '</div>';
    }

    private static String money(Decimal value, String symbol) {
        return (value < 0 ? '-' : '') + symbol + value.abs().format();
    }

    // The document styles every table as a data table (grid, grey cells, full width). Chart layout tables opt out inline.
    private static String plain(String html) {
        Matcher tags = Pattern.compile('<(td|table)\\b[^>]*>').matcher(html);
        String result = '';
        Integer copied = 0;
        while (tags.find()) {
            String tag = tags.group();
            String extra = 'border:none;';
            if (tags.group(1) == 'table') {
                Matcher width = Pattern.compile(' width="([0-9]+%)"').matcher(tag);
                extra += 'width:' + (width.find() ? width.group(1) : 'auto') + ';margin:0 auto;';
            } else if (!tag.contains('background-color')) {
                extra += 'background-color:#ffffff;';
            }
            tag = tag.contains('style="') ? tag.replace('style="', 'style="' + extra) : tag.removeEnd('>') + ' style="' + extra + '">';
            result += html.substring(copied, tags.start()) + tag;
            copied = tags.end();
        }
        return result + html.substring(copied);
    }

    private static String empty(Map<String, Object> spec) {
        return '<p style="text-align:center"><b>' + escapeText(setting(spec, 'title', '')) + '</b><br/><i>No data</i></p>';
    }

    private static String setting(Map<String, Object> spec, String key, String fallback) {
        return spec.get(key) == null ? fallback : String.valueOf(spec.get(key));
    }

    private static Boolean flag(Map<String, Object> spec, String key) {
        return spec.get(key) == null || Boolean.valueOf(String.valueOf(spec.get(key)));
    }

    private static String textColor(String color) {
        String digits = '0123456789abcdef';
        String hex = color.substring(1).toLowerCase();
        Integer light = 0;
        List<Integer> weights = new List<Integer>{ 299, 587, 114 };
        for (Integer i = 0; i < 3; i++) {
            light += (digits.indexOf(hex.substring(i * 2, i * 2 + 1)) * 16 + digits.indexOf(hex.substring(i * 2 + 1, i * 2 + 2))) * weights[i];
        }
        return light > 140000 ? '#222222' : '#ffffff';
    }

    // Sort order, "Others" for small pie or donut slices, and the maximum number of groups.
    private static List<Point> arrange(Map<String, Object> spec, List<Point> points, String field, Boolean round) {
        List<Point> ordered = new List<Point>(points);
        String sortBy = setting(spec, 'sortBy', 'category');
        if (sortBy == 'valueAsc' || sortBy == 'valueDesc') {
            List<Point> sorted = new List<Point>();
            for (Point point : ordered) {
                Integer at = 0;
                while (at < sorted.size() && (sortBy == 'valueAsc'
                    ? amount(sorted[at], field) <= amount(point, field)
                    : amount(sorted[at], field) >= amount(point, field))) {
                    at++;
                }
                if (at == sorted.size()) { sorted.add(point); } else { sorted.add(at, point); }
            }
            ordered = sorted;
        }
        Integer limitTo = 0;
        try {
            limitTo = Integer.valueOf(setting(spec, 'maxGroups', '0'));
        } catch (Exception ignored) {
            limitTo = 0;
        }
        if (!round) {
            while (limitTo > 0 && ordered.size() > limitTo) { ordered.remove(ordered.size() - 1); }
            return ordered;
        }
        limitTo = limitTo < 2 || limitTo > 6 ? 6 : limitTo;
        Decimal total = 0;
        for (Point point : ordered) { total += amount(point, field); }
        if (total == 0) { return new List<Point>(); }
        Decimal others = 0;
        List<Point> kept = new List<Point>();
        for (Point point : ordered) {
            if (flag(spec, 'combineSmall') && amount(point, field) <= total * 0.03) { others += amount(point, field); }
            else if (amount(point, field) > 0) { kept.add(point); }
        }
        while (kept.size() > (others > 0 ? limitTo - 1 : limitTo)) {
            Integer smallest = 0;
            for (Integer i = 1; i < kept.size(); i++) {
                if (amount(kept[i], field) < amount(kept[smallest], field)) { smallest = i; }
            }
            others += amount(kept[smallest], field);
            kept.remove(smallest);
        }
        if (others > 0) { kept.add(new Point('Others', new Map<String, Decimal>{ field => others })); }
        return kept;
    }

    private static Decimal amount(Point point, String field) {
        Decimal value = point.values.get(field);
        return value == null ? 0 : value.abs();
    }

    private static String compact(Decimal value, String symbol) {
        if (value >= 1000000) { return symbol + String.valueOf((value / 1000000).setScale(1)).removeEnd('.0') + 'M'; }
        if (value >= 10000) { return symbol + String.valueOf((value / 1000).setScale(1)).removeEnd('.0') + 'K'; }
        return symbol + value.setScale(0).format();
    }

    /*
     * Pie and donut are images, drawn after the document is saved (PdfChartService). Until then the document holds a placeholder:
     * the chart's data in an attribute, and inside it a drawing for the on-screen preview. It must not contain another div.
     */
    private static String placeholder(Map<String, Object> spec, List<Point> points, String field, String chartType, Boolean pageBreak) {
        List<Object> labels = new List<Object>();
        List<Object> values = new List<Object>();
        for (Point point : points) {
            labels.add(point.category);
            values.add(amount(point, field));
        }
        List<Object> colors = spec.get('colors') instanceof List<Object> ? (List<Object>) spec.get('colors') : new List<Object>();
        List<String> defaults = new List<String>{ '#007CBA', '#C23934', '#61BD4F', '#EFB21E', '#9050E9', '#FF5B00' };
        List<Object> safeColors = new List<Object>();
        for (Integer i = 0; i < 6; i++) {
            String color = i < colors.size() ? String.valueOf(colors[i]) : defaults[i];
            safeColors.add(Pattern.matches('#[0-9a-fA-F]{6}', color) ? color : defaults[i]);
        }
        Map<String, Object> chart = new Map<String, Object>{
            'type' => chartType, 'labels' => labels, 'values' => values, 'colors' => safeColors,
            'title' => setting(spec, 'title', 'Chart'), 'subtitle' => setting(spec, 'subtitle', ''), 'footer' => setting(spec, 'footer', ''),
            'showValues' => flag(spec, 'showValueLabels'), 'showPercentages' => flag(spec, 'showPercentages'),
            'showTotal' => flag(spec, 'showTotal'), 'showLegend' => flag(spec, 'showLegend'),
            'legendPosition' => setting(spec, 'legendPosition', 'bottom'), 'size' => setting(spec, 'size', 'medium'),
            'symbol' => setting(spec, 'currencySymbol', ''), 'pageBreak' => pageBreak == true
        };
        String encoded = EncodingUtil.urlEncode(JSON.serialize(chart), 'UTF-8');
        return '<div class="dx-chart" data-dx-chart="' + encoded + '">' + block(chart, preview(chart)) + '</div>';
    }

    private static List<Decimal> numbers(Map<String, Object> chart) {
        List<Decimal> values = new List<Decimal>();
        for (Object value : (List<Object>) chart.get('values')) { values.add(Decimal.valueOf(String.valueOf(value))); }
        return values;
    }

    private static List<String> strings(Object items) {
        List<String> result = new List<String>();
        for (Object item : (List<Object>) items) { result.add(String.valueOf(item)); }
        return result;
    }

    private static List<String> sliceTexts(Map<String, Object> chart, List<Decimal> values, Decimal total) {
        List<String> texts = new List<String>();
        for (Decimal value : values) {
            if (flag(chart, 'showPercentages')) { texts.add(String.valueOf((value * 100 / total).round()) + '%'); }
            else if (flag(chart, 'showValues')) { texts.add(compact(value, setting(chart, 'symbol', ''))); }
            else { texts.add(''); }
        }
        return texts;
    }

    private static Decimal sum(List<Decimal> values) {
        Decimal total = 0;
        for (Decimal value : values) { total += value; }
        return total == 0 ? 1 : total;
    }

    /** The PNG of a placeholder's chart. */
    public static Blob image(Map<String, Object> chart) {
        List<Decimal> values = numbers(chart);
        Decimal total = sum(values);
        String centre = flag(chart, 'showTotal') ? compact(total, setting(chart, 'symbol', '')) : null;
        return PdfChartImage.draw(setting(chart, 'type', 'pie'), values, strings(chart.get('colors')), sliceTexts(chart, values, total), centre);
    }

    /** What replaces a placeholder once its image is saved. */
    public static String imageBlock(Map<String, Object> chart, String imageUrl) {
        Boolean large = setting(chart, 'size', '') == 'large';
        return block(chart, '<img src="' + imageUrl + '" width="' + (large ? '460' : '320') + '" height="' + (large ? '276' : '192') + '"/>');
    }

    public static String unavailable() {
        return '<p style="text-align:center"><i>Chart unavailable</i></p>';
    }

    // Title, picture, legend and footer, shared by the preview and the printed chart.
    private static String block(Map<String, Object> chart, String picture) {
        String result = '<span style="display:block;text-align:center;page-break-inside:avoid;'
            + (flag(chart, 'pageBreak') && chart.get('pageBreak') != null ? 'page-break-before:always;' : '') + '">';
        result += '<b style="font-size:13px">' + escapeText(setting(chart, 'title', '')) + '</b>';
        if (String.isNotBlank(setting(chart, 'subtitle', ''))) { result += '<br/>' + escapeText(setting(chart, 'subtitle', '')); }
        String legend = '';
        if (flag(chart, 'showLegend')) {
            List<Decimal> values = numbers(chart);
            Decimal total = sum(values);
            List<String> labels = strings(chart.get('labels'));
            List<String> colors = strings(chart.get('colors'));
            legend = '<table border="0" cellpadding="2" cellspacing="0" align="center">';
            for (Integer i = 0; i < labels.size(); i++) {
                legend += '<tr><td style="width:10px;background-color:' + colors[Math.mod(i, colors.size())] + '">&nbsp;</td>'
                    + '<td style="text-align:left' + (labels[i].length() <= 45 ? ';white-space:nowrap' : '') + '">' + escapeText(labels[i]) + '</td>';
                if (flag(chart, 'showValues')) {
                    legend += '<td style="text-align:right">' + escapeText(setting(chart, 'symbol', '') + values[i].format()) + '</td>';
                }
                if (flag(chart, 'showPercentages')) {
                    legend += '<td style="text-align:right">' + String.valueOf((values[i] * 100 / total).round()) + '%</td>';
                }
                legend += '</tr>';
            }
            legend = plain(legend + '</table>');
        }
        if (setting(chart, 'legendPosition', '') == 'right' && legend != '') {
            // The picture and legend are inserted after the layout tags are styled, so they are not styled twice.
            result += plain('<table border="0" align="center"><tr><td>[picture]</td><td style="vertical-align:middle">[legend]</td></tr></table>')
                .replace('[picture]', picture).replace('[legend]', legend);
        } else {
            result += '<br/>' + picture + legend;
        }
        if (String.isNotBlank(setting(chart, 'footer', ''))) { result += '<br/>' + escapeText(setting(chart, 'footer', '')); }
        return result + '</span>';
    }

    // On screen only: the same slices as an inline SVG, which PDF engines cannot draw (the image replaces it).
    private static String preview(Map<String, Object> chart) {
        List<Decimal> values = numbers(chart);
        Decimal total = sum(values);
        List<String> colors = strings(chart.get('colors'));
        Boolean large = setting(chart, 'size', '') == 'large';
        String svg = '<svg viewBox="0 0 600 360" width="' + (large ? '460' : '320') + '" height="' + (large ? '276' : '192') + '">';
        Double before = 0;
        for (Integer i = 0; i < values.size(); i++) {
            Double share = (Double) (values[i] / total);
            Double middle = before + share / 2;
            // A stroked circle segment: simple, and identical for pie (wide stroke from the centre) and donut.
            Boolean donut = setting(chart, 'type', '') == 'donut';
            Double radius = donut ? 99 : 69;
            Double length = 2 * Math.PI * radius;
            svg += '<circle cx="300" cy="180" r="' + String.valueOf(radius) + '" fill="none" stroke="' + colors[Math.mod(i, colors.size())]
                + '" stroke-width="' + (donut ? '78' : '138') + '" stroke-dasharray="' + String.valueOf(share * length) + ' ' + String.valueOf(length)
                + '" stroke-dashoffset="' + String.valueOf(-before * length) + '" transform="rotate(-90 300 180)"></circle>';
            before += share;
        }
        return svg + '</svg>';
    }

    public static String escapeText(String value) {
        if (value == null) { return ''; }
        return value.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;').replace('\'', '&#39;');
    }
}
