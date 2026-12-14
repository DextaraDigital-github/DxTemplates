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
        if (chartType == 'gauge') { return gauge(spec, points, series[0].get('field'), pageBreak); }
        if (!round && !new Set<String>{ 'verticalBar', 'horizontalBar', 'stackedBar', 'line' }.contains(chartType)) { return ''; }
        if (chartType == 'line') { return line(spec, points, series, pageBreak); }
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
        Decimal safeValue = value == null ? 0 : value;
        String safeSymbol = symbol == null ? '' : symbol;
        if (String.isBlank(safeSymbol)) {
            return (safeValue < 0 ? '-' : '') + safeValue.abs().format();
        }
        Decimal scaled = safeValue.setScale(2, RoundingMode.HALF_UP);
        Integer scale = (scaled == scaled.setScale(0, RoundingMode.DOWN)) ? 0 : 2;
        return (scaled < 0 ? '-' : '') + safeSymbol + MergeValueFormatter.formatDecimal(scaled.abs(), scale);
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

    // What every image chart carries from its settings to the drawing step.
    private static Map<String, Object> common(Map<String, Object> spec, String chartType, Boolean pageBreak) {
        return new Map<String, Object>{
            'type' => chartType, 'title' => setting(spec, 'title', 'Chart'), 'subtitle' => setting(spec, 'subtitle', ''),
            'footer' => setting(spec, 'footer', ''), 'showValues' => flag(spec, 'showValueLabels'),
            'showPercentages' => flag(spec, 'showPercentages'), 'showLegend' => flag(spec, 'showLegend'),
            'legendPosition' => setting(spec, 'legendPosition', 'bottom'), 'size' => setting(spec, 'size', 'medium'),
            'symbol' => setting(spec, 'currencySymbol', ''), 'pageBreak' => pageBreak == true
        };
    }

    private static String wrap(Map<String, Object> chart) {
        String encoded = EncodingUtil.urlEncode(JSON.serialize(chart), 'UTF-8');
        return '<div class="dx-chart" data-dx-chart="' + encoded + '">' + block(chart, preview(chart)) + '</div>';
    }

    private static String colorAt(Map<String, Object> spec, Integer index, String fallback) {
        List<Object> colors = spec.get('colors') instanceof List<Object> ? (List<Object>) spec.get('colors') : new List<Object>();
        String color = index < colors.size() ? String.valueOf(colors[index]) : fallback;
        return Pattern.matches('#[0-9a-fA-F]{6}', color) ? color : fallback;
    }

    // One number (the total of the value field) against the target set in the designer.
    private static String gauge(Map<String, Object> spec, List<Point> points, String field, Boolean pageBreak) {
        Decimal target = 0;
        try {
            target = Decimal.valueOf(setting(spec, 'target', '0'));
        } catch (Exception ignored) {
            target = 0;
        }
        if (target <= 0) {
            return '<p style="text-align:center"><b>' + escapeText(setting(spec, 'title', '')) + '</b><br/><i>No target set</i></p>';
        }
        Decimal total = 0;
        for (Point point : points) {
            Decimal value = point.values.get(field);
            total += value == null ? 0 : value;
        }
        Map<String, Object> chart = common(spec, 'gauge', pageBreak);
        chart.put('value', total);
        chart.put('target', target);
        chart.put('colors', new List<Object>{ colorAt(spec, 0, '#007CBA') });
        return wrap(chart);
    }

    // Up to four lines over up to twelve categories.
    private static String line(Map<String, Object> spec, List<Point> points, List<Map<String, String>> series, Boolean pageBreak) {
        Map<String, Object> limited = new Map<String, Object>(spec);
        Integer most = 0;
        try {
            most = Integer.valueOf(setting(spec, 'maxGroups', '0'));
        } catch (Exception ignored) {
            most = 0;
        }
        limited.put('maxGroups', most > 0 && most < 12 ? most : 12);
        List<Point> kept = arrange(limited, points, series[0].get('field'), false);
        List<Object> names = new List<Object>();
        for (Point point : kept) { names.add(point.category); }
        List<Object> lines = new List<Object>();
        List<Object> colors = new List<Object>();
        List<Object> keys = new List<Object>();
        for (Integer i = 0; i < Math.min(4, series.size()); i++) {
            List<Object> values = new List<Object>();
            for (Point point : kept) {
                Decimal value = point.values.get(series[i].get('field'));
                values.add(value == null ? 0 : value);
            }
            lines.add(values);
            colors.add(series[i].get('color'));
            keys.add(series[i].get('label'));
        }
        Map<String, Object> chart = common(spec, 'line', pageBreak);
        chart.put('labels', names);
        chart.put('lines', lines);
        chart.put('keys', keys);
        chart.put('colors', colors);
        return wrap(chart);
    }

    private static List<List<Decimal>> lineValues(Map<String, Object> chart) {
        List<List<Decimal>> result = new List<List<Decimal>>();
        for (Object line : (List<Object>) chart.get('lines')) {
            result.add(numbers(new Map<String, Object>{ 'values' => line }));
        }
        return result;
    }

    private static Decimal gaugeShare(Map<String, Object> chart) {
        return Decimal.valueOf(String.valueOf(chart.get('value'))) / Decimal.valueOf(String.valueOf(chart.get('target')));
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

    // The pictures have drawings for these signs only; another currency shows in the legend text, not in the picture.
    private static String imageSymbol(Map<String, Object> chart) {
        String symbol = setting(chart, 'symbol', '');
        return new Set<String>{ '$', '€', '£', '₹' }.contains(symbol) ? symbol : '';
    }

    private static List<String> sliceTexts(Map<String, Object> chart, List<Decimal> values, Decimal total) {
        String symbol = imageSymbol(chart);
        List<String> texts = new List<String>();
        for (Decimal value : values) {
            if (flag(chart, 'showPercentages')) { texts.add(String.valueOf((value * 100 / total).round()) + '%'); }
            else if (flag(chart, 'showValues')) { texts.add(compact(value, symbol)); }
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
        String symbol = imageSymbol(chart);
        if (setting(chart, 'type', '') == 'gauge') {
            Decimal value = Decimal.valueOf(String.valueOf(chart.get('value')));
            Boolean showValues = flag(chart, 'showValues');
            return PdfChartImage.gauge(
                gaugeShare(chart), strings(chart.get('colors'))[0],
                flag(chart, 'showPercentages') ? String.valueOf((gaugeShare(chart) * 100).round()) + '%' : null,
                showValues ? (value < 0 ? '-' : '') + compact(value.abs(), symbol) : null,
                showValues ? new List<String>{ '0', compact(Decimal.valueOf(String.valueOf(chart.get('target'))), symbol) } : null
            );
        }
        if (setting(chart, 'type', '') == 'line') {
            List<List<Decimal>> lines = lineValues(chart);
            List<String> texts;
            // Numbers on the points are only readable with a single line.
            if (flag(chart, 'showValues') && lines.size() == 1) {
                texts = new List<String>();
                for (Decimal value : lines[0]) { texts.add((value < 0 ? '-' : '') + compact(value.abs(), symbol)); }
            }
            return PdfChartImage.lines(lines, strings(chart.get('colors')), texts);
        }
        List<Decimal> values = numbers(chart);
        Decimal total = sum(values);
        String centre = flag(chart, 'showTotal') ? compact(total, symbol) : null;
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
        Boolean large = setting(chart, 'size', '') == 'large';
        if (setting(chart, 'type', '') == 'line') {
            List<String> names = strings(chart.get('labels'));
            // Equal columns as wide as the picture, so each name sits under its point.
            String row = '<table width="' + (large ? '460' : '320') + '" border="0" cellpadding="0" cellspacing="0" align="center" style="border:none;'
                + 'table-layout:fixed;margin:0 auto;width:' + (large ? '460' : '320') + 'px"><tr>';
            for (String name : names) {
                row += '<td style="border:none;background-color:#ffffff;padding:0;text-align:center;font-size:8px;word-wrap:break-word;width:'
                    + String.valueOf(100 / Decimal.valueOf(names.size()).setScale(0)) + '%">' + escapeText(name) + '</td>';
            }
            picture += row + '</tr></table>';
            if (flag(chart, 'showLegend')) {
                List<String> keys = strings(chart.get('keys'));
                List<String> colors = strings(chart.get('colors'));
                legend = '<table border="0" cellpadding="2" cellspacing="0" align="center">';
                for (Integer i = 0; i < keys.size(); i++) {
                    legend += '<tr><td style="width:10px;background-color:' + colors[i] + '">&nbsp;</td><td style="text-align:left">' + escapeText(keys[i]) + '</td></tr>';
                }
                legend = plain(legend + '</table>');
            }
        } else if (flag(chart, 'showLegend') && setting(chart, 'type', '') != 'gauge') {
            List<Decimal> values = numbers(chart);
            Decimal total = sum(values);
            List<String> labels = strings(chart.get('labels'));
            List<String> colors = strings(chart.get('colors'));
            legend = '<table border="0" cellpadding="2" cellspacing="0" align="center">';
            for (Integer i = 0; i < labels.size(); i++) {
                legend += '<tr><td style="width:10px;background-color:' + colors[Math.mod(i, colors.size())] + '">&nbsp;</td>'
                    + '<td style="text-align:left' + (labels[i].length() <= 45 ? ';white-space:nowrap' : '') + '">' + escapeText(labels[i]) + '</td>';
                if (flag(chart, 'showValues')) {
                    legend += '<td style="text-align:right">' + escapeText(money(values[i], setting(chart, 'symbol', ''))) + '</td>';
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
        Boolean wide = setting(chart, 'size', '') == 'large';
        String open = '<svg viewBox="0 0 600 360" width="' + (wide ? '460' : '320') + '" height="' + (wide ? '276' : '192') + '">';
        if (setting(chart, 'type', '') == 'gauge') {
            Double share = (Double) Math.max(0, Math.min(1, gaugeShare(chart)));
            Double length = Math.PI * 181;
            String arc = '<path d="M 119 280 A 181 181 0 0 1 481 280" fill="none" stroke-width="78" ';
            return open + arc + 'stroke="#888888"></path>' + arc + 'stroke="' + strings(chart.get('colors'))[0] + '" stroke-dasharray="'
                + String.valueOf(share * length) + ' ' + String.valueOf(length) + '"></path><text x="300" y="260" font-size="40" text-anchor="middle">'
                + String.valueOf((gaugeShare(chart) * 100).round()) + '%</text></svg>';
        }
        if (setting(chart, 'type', '') == 'line') {
            List<List<Decimal>> lines = lineValues(chart);
            Decimal low = 0;
            Decimal high = 0;
            for (List<Decimal> line : lines) {
                for (Decimal value : line) {
                    low = Math.min(low, value);
                    high = Math.max(high, value);
                }
            }
            Decimal range = high - low == 0 ? 1 : high - low;
            String shapes = '';
            for (Integer i = 0; i < lines.size(); i++) {
                List<String> corners = new List<String>();
                for (Integer p = 0; p < lines[i].size(); p++) {
                    corners.add(String.valueOf(((p + 0.5) * 600 / lines[i].size()).setScale(1)) + ','
                        + String.valueOf((340 - (lines[i][p] - low) * 290 / range).setScale(1)));
                }
                shapes += '<polyline fill="none" stroke-width="6" stroke="' + strings(chart.get('colors'))[i] + '" points="' + String.join(corners, ' ') + '"></polyline>';
            }
            return open + shapes + '</svg>';
        }
        List<Decimal> values = numbers(chart);
        Decimal total = sum(values);
        List<String> colors = strings(chart.get('colors'));
        String svg = open;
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
