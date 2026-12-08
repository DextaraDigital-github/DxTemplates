/**
 * Draws pie, donut, gauge and line charts as PNG images in pure Apex (no outside service), 600 x 360 pixels.
 * Blob.toPdf and Visualforce PDFs cannot draw SVG, and show an image only when it was saved in an earlier transaction.
 */
public with sharing class PdfChartImage {
    private static String paletteHex;
    private static final Long ADLER_MODULUS = 65521;
    private static final List<Long> CRC_TABLE = buildCrcTable();
    private static final List<Integer> LENGTH_BASE = new List<Integer>{
        3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23,
        27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258
    };
    private static final List<Integer> LENGTH_EXTRA = new List<Integer>{
        0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2,
        2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0
    };


    /**
     * @param chartType 'pie' or 'donut'
     * @param values one number per slice (at most six)
     * @param colors one #rrggbb per slice
     * @param texts the label of each slice, or null for none
     * @param centre text in the middle of a donut, or null
     */
    public static Blob draw(String chartType, List<Decimal> values, List<String> colors, List<String> texts, String centre) {
        Integer width = 600;
        Integer height = 360;
        Decimal total = 0;
        for (Decimal value : values) {
            total += value == null ? 0 : value.abs();
        }
        if (total == 0) {
            total = 1;
        }
        List<String> inks = new List<String>();
        List<List<String>> onSlice = new List<List<String>>();
        paletteHex = buildPalette(colors, onSlice);

        List<PdfChartGlyphs.Label> labels = new List<PdfChartGlyphs.Label>();
        Double before = 0;
        for (Integer slice = 0; slice < values.size(); slice++) {
            Double value = doubleValue(values[slice] == null ? 0 : values[slice].abs());
            Double share = value / doubleValue(total);
            Double start = before / doubleValue(total) * 6.283185307179586;
            Double angle = (before + value / 2) / doubleValue(total) * 6.283185307179586;
            before += value;
            String text = texts == null || slice >= texts.size() ? null : texts[slice];
            if (share < 0.03 || String.isEmpty(text)) {
                continue;
            }
            PdfChartGlyphs.Label inside = labelInside(
                text, start, (Double) (share * 6.283185307179586), angle, chartType == 'donut' ? 60 : 0, Math.mod(slice, 6), onSlice
            );
            if (inside != null) {
                labels.add(inside);
                continue;
            }
            Double x = 300 + Math.sin(angle) * (146 + PdfChartGlyphs.width(text) / 2);
            Double y = 180 - Math.cos(angle) * 160;
            labels.add(new PdfChartGlyphs.Label(Math.round(x), Math.round(y), text));
        }
        if (chartType == 'donut' && String.isNotEmpty(centre) && PdfChartGlyphs.width(centre) <= 118) {
            labels.add(new PdfChartGlyphs.Label(300, 180, centre));
        }

        Deflater encoder = new Deflater();
        for (Integer y = 0; y < height; y++) {
            String row = pieRow(chartType, y, values, total, width);
            if (!labels.isEmpty()) {
                row = PdfChartGlyphs.paint(row, y, labels);
            }
            encoder.writeRow(row);
        }
        return png(encoder);
    }

    private static Blob png(Deflater encoder) {
        encoder.finish();
        String pngHex = '89504e470d0a1a0a';
        pngHex += chunk('IHDR', wordHex(600) + wordHex(360) + '0803000000');
        pngHex += chunk('PLTE', paletteHex);
        pngHex += chunk('IDAT', '7801' + encoder.outputHex + wordHex(encoder.adler()));
        pngHex += chunk('IEND', '');
        return EncodingUtil.convertFromHex(pngHex);
    }

    /**
     * A half-circle gauge.
     * @param share how far the arc is filled, 0 to 1
     * @param color #rrggbb of the filled part
     * @param centre text inside the arc, or null
     * @param under text below the arc, or null
     * @param ends labels under the left and right end of the arc, or null
     */
    public static Blob gauge(Decimal share, String color, String centre, String under, List<String> ends) {
        paletteHex = buildPalette(new List<String>{ color }, new List<List<String>>());
        List<PdfChartGlyphs.Label> labels = new List<PdfChartGlyphs.Label>();
        if (String.isNotEmpty(centre)) { labels.add(new PdfChartGlyphs.Label(300, 250, centre)); }
        if (String.isNotEmpty(under)) { labels.add(new PdfChartGlyphs.Label(300, 320, under)); }
        if (ends != null) {
            labels.add(new PdfChartGlyphs.Label(119, 320, ends[0]));
            labels.add(new PdfChartGlyphs.Label(481, 320, ends[1]));
        }
        Double filled = doubleValue(Math.max(0, Math.min(1, share == null ? 0 : share)));
        // Pixels left of this direction (seen from the centre) are filled. Angle 0 is the left end, pi the right end.
        Double turn = filled * Math.PI;
        Integer centreY = 280;
        Deflater encoder = new Deflater();
        for (Integer y = 0; y < 360; y++) {
            String row = repeatByte(0, 600);
            Double dy = centreY - (y + 0.5);
            if (dy >= 0 && dy < 220) {
                Double outerHalf = Math.sqrt(220.0 * 220.0 - dy * dy);
                Double innerHalf = dy < 142 ? Math.sqrt(142.0 * 142.0 - dy * dy) : 0;
                Integer split = filled >= 1 ? 600 : filled <= 0 ? 0 : dy < 0.001 ? 300
                    : ceilToInt(300 - dy * Math.cos(turn) / Math.max(Math.sin(turn), 0.000001) - 0.5);
                if (innerHalf > 0) {
                    row = band(row, ceilToInt(300 - outerHalf - 0.5), ceilToInt(300 - innerHalf - 0.5), split);
                    row = band(row, floorToInt(300 + innerHalf - 0.5) + 1, floorToInt(300 + outerHalf - 0.5) + 1, split);
                } else {
                    row = band(row, ceilToInt(300 - outerHalf - 0.5), floorToInt(300 + outerHalf - 0.5) + 1, split);
                }
            }
            if (!labels.isEmpty()) { row = PdfChartGlyphs.paint(row, y, labels); }
            encoder.writeRow(row);
        }
        return png(encoder);
    }

    private static String band(String row, Integer first, Integer finish, Integer split) {
        Integer middle = Math.max(first, Math.min(finish, split));
        return paintSpan(paintSpan(row, first, middle, 2), middle, finish, 1);
    }

    /**
     * Lines over equally wide columns: point i sits in the middle of column i, so names printed below in equal columns line up.
     * @param series one list of values per line (at most six lines, all of the same length)
     * @param colors one #rrggbb per line
     * @param texts a label above each point of the first line, or null
     */
    public static Blob lines(List<List<Decimal>> series, List<String> colors, List<String> texts) {
        paletteHex = buildPalette(colors, new List<List<String>>());
        Integer count = series[0].size();
        Decimal low = 0;
        Decimal high = 0;
        for (List<Decimal> line : series) {
            for (Decimal value : line) {
                low = Math.min(low, value);
                high = Math.max(high, value);
            }
        }
        Decimal range = high - low == 0 ? 1 : high - low;
        Double column = 600.0 / count;
        List<List<Integer>> xs = new List<List<Integer>>();
        List<List<Integer>> ys = new List<List<Integer>>();
        for (List<Decimal> line : series) {
            List<Integer> x = new List<Integer>();
            List<Integer> y = new List<Integer>();
            for (Integer i = 0; i < count; i++) {
                x.add(floorToInt((i + 0.5) * column));
                y.add(340 - floorToInt(doubleValue((line[i] - low) / range) * 290));
            }
            xs.add(x);
            ys.add(y);
        }
        List<PdfChartGlyphs.Label> labels = new List<PdfChartGlyphs.Label>();
        if (texts != null) {
            Integer widest = 0;
            for (String text : texts) { widest = Math.max(widest, PdfChartGlyphs.width(text)); }
            // Crowded points get a label on every second (or third) point rather than overlapping text.
            Integer step = Math.max(1, ceilToInt((widest + 4) / column));
            for (Integer i = 0; i < count; i += step) {
                Integer half = PdfChartGlyphs.width(texts[i]) / 2;
                labels.add(new PdfChartGlyphs.Label(Math.max(half, Math.min(600 - half, xs[0][i])), ys[0][i] - 28, texts[i]));
            }
        }
        Integer zeroRow = 340 - floorToInt(doubleValue((0 - low) / range) * 290);
        Set<Integer> grid = new Set<Integer>();
        for (Integer quarter = 1; quarter <= 4; quarter++) { grid.add(340 - quarter * 290 / 4); }

        Deflater encoder = new Deflater();
        for (Integer y = 0; y < 360; y++) {
            String row = y == zeroRow ? repeatByte(1, 600) : grid.contains(y) ? repeatByte(14, 600) : repeatByte(0, 600);
            for (Integer line = series.size() - 1; line >= 0; line--) {
                Integer shade = 2 + Math.mod(line, 6);
                for (Integer i = 0; i + 1 < count; i++) {
                    Integer x0 = xs[line][i];
                    Integer x1 = xs[line][i + 1];
                    Integer y0 = ys[line][i];
                    Integer y1 = ys[line][i + 1];
                    if (y < Math.min(y0, y1) - 3 || y > Math.max(y0, y1) + 3) { continue; }
                    Integer dx = x1 - x0;
                    Integer dy = y1 - y0;
                    if (dy == 0) {
                        row = paintSpan(row, x0, x1, shade);
                        continue;
                    }
                    Double middle = x0 + (y - y0) * doubleValue(dx) / doubleValue(dy);
                    Double half = 3.0 * Math.sqrt(doubleValue(dx * dx + dy * dy)) / Math.abs(doubleValue(dy));
                    row = paintSpan(row, Math.max(x0, floorToInt(middle - half)), Math.min(x1, ceilToInt(middle + half)), shade);
                }
                for (Integer i = 0; i < count; i++) {
                    Integer away = y - ys[line][i];
                    if (Math.abs(away) <= 7) {
                        Integer extent = floorToInt(Math.sqrt(49.0 - away * away));
                        row = paintSpan(row, xs[line][i] - extent, xs[line][i] + extent + 1, shade);
                    }
                }
            }
            if (!labels.isEmpty()) { row = PdfChartGlyphs.paint(row, y, labels); }
            encoder.writeRow(row);
        }
        return png(encoder);
    }

    // 0 white, 1 grey, 2-7 slices, 8-13 slice edges, 14-16 text greys, 17-34 text on each slice.
    private static String buildPalette(List<String> colors, List<List<String>> onSlice) {
        List<String> defaults = new List<String>{ '007cba', 'c23934', '61bd4f', 'efb21e', '9050e9', 'ff5b00' };
        String slices = '';
        String edges = '';
        String onSlices = '';
        Integer next = 17;
        for (Integer i = 0; i < 6; i++) {
            String color = colors != null && i < colors.size() && colors[i] != null && Pattern.matches('#[0-9a-fA-F]{6}', colors[i])
                ? colors[i].substring(1).toLowerCase() : defaults[i];
            slices += color;
            edges += mix(color, 'ffffff', 0.5);
            Integer light = channel(color, 0) * 299 + channel(color, 2) * 587 + channel(color, 4) * 114;
            String text = light > 140000 ? '222222' : 'ffffff';
            List<String> codes = new List<String>();
            for (Integer level = 1; level <= 3; level++) {
                onSlices += mix(color, text, level / 3.0);
                codes.add(byteHex(next++));
            }
            onSlice.add(codes);
        }
        return 'ffffff888888' + slices + edges + 'bcbcbc7c7c7c222222' + onSlices;
    }

    private static Integer channel(String color, Integer at) {
        return hexValue(color.substring(at, at + 1)) * 16 + hexValue(color.substring(at + 1, at + 2));
    }

    private static String mix(String fromColor, String toColor, Decimal amount) {
        String result = '';
        for (Integer at = 0; at < 6; at += 2) {
            Integer value = channel(fromColor, at);
            result += byteHex((value + (channel(toColor, at) - value) * amount).round().intValue());
        }
        return result;
    }

    private static PdfChartGlyphs.Label labelInside(
        String text, Double start, Double sweep, Double middle, Integer innerRadius, Integer colour, List<List<String>> onSlice
    ) {
        Double halfWidth = (PdfChartGlyphs.width(text) - 3) / 2.0;
        List<Integer> radii = innerRadius > 0 ? new List<Integer>{ 99, 106 } : new List<Integer>{ 92, 108 };
        for (Integer radius : radii) {
            Double x = 300 + Math.sin(middle) * radius;
            Double y = 180 - Math.cos(middle) * radius;
            Boolean fits = true;
            for (Integer corner = 0; corner < 4; corner++) {
                Double fromX = x - 300 + (Math.mod(corner, 2) == 0 ? -halfWidth : halfWidth);
                Double fromY = y - 180 + (corner < 2 ? -15.0 : 15.0);
                Double distance = Math.sqrt(fromX * fromX + fromY * fromY);
                Double turn = Math.atan2(fromX, -fromY) - start;
                while (turn < 0) {
                    turn += 6.283185307179586;
                }
                if (distance > 135 || distance < innerRadius + 3 || turn > sweep) {
                    fits = false;
                    break;
                }
            }
            if (fits) {
                return new PdfChartGlyphs.Label(Math.round(x), Math.round(y) + 2, text, onSlice[colour]);
            }
        }
        return null;
    }

    private static String pieRow(
        String chartType, Integer y, List<Decimal> values, Decimal total, Integer width
    ) {
        Double centerX = 300.0;
        Double centerY = 180.0;
        Double outerRadius = 138.0;
        Double sampleY = y + 0.5;
        Double dy = sampleY - centerY;
        Double outerSquared = outerRadius * outerRadius - dy * dy;
        if (outerSquared <= 0) {
            return repeatByte(0, width);
        }
        Double outerExtent = Math.sqrt(outerSquared);
        Integer left = ceilToInt(centerX - outerExtent - 0.5);
        Integer right = floorToInt(centerX + outerExtent - 0.5) + 1;
        left = Math.max(0, left);
        right = Math.min(width, right);
        if (left >= right) {
            return repeatByte(0, width);
        }

        List<Integer> splits = new List<Integer>{ left, right };
        if (dy < 0) {
            Integer startBoundary = floorToInt(centerX - 0.5);
            if (startBoundary > left && startBoundary < right) {
                splits.add(startBoundary);
                splits.add(Math.min(right, startBoundary + 1));
            }
        }
        Double cumulative = 0;
        for (Integer index = 0; index < values.size(); index++) {
            cumulative += doubleValue(values[index] == null ? 0 : values[index].abs());
            if (index == values.size() - 1 || cumulative >= doubleValue(total)) {
                continue;
            }
            Double angle = cumulative / doubleValue(total) * 6.283185307179586;
            Double rayX = Math.sin(angle);
            Double rayY = -Math.cos(angle);
            if (Math.abs(rayY) < 0.000001) {
                continue;
            }
            Double rayDistance = dy / rayY;
            if (rayDistance <= 0 || rayDistance > outerRadius) {
                continue;
            }
            Double crossing = centerX + rayDistance * rayX;
            Integer pixel = floorToInt(crossing - 0.5);
            if (pixel > left && pixel < right) {
                splits.add(pixel);
                splits.add(Math.min(right, pixel + 1));
            }
        }
        if (chartType == 'donut') {
            Double innerRadius = 60.0;
            Double innerSquared = innerRadius * innerRadius - dy * dy;
            if (innerSquared > 0) {
                Double innerExtent = Math.sqrt(innerSquared);
                Integer innerLeft = ceilToInt(centerX - innerExtent - 0.5);
                Integer innerRight = floorToInt(centerX + innerExtent - 0.5) + 1;
                if (innerLeft > left && innerLeft < right) {
                    splits.add(innerLeft);
                }
                if (innerRight > left && innerRight < right) {
                    splits.add(innerRight);
                }
            }
        }
        splits.sort();
        String row = repeatByte(0, width);
        Integer previous = -1;
        for (Integer splitIndex = 0; splitIndex < splits.size() - 1; splitIndex++) {
            Integer first = Math.max(left, splits[splitIndex]);
            Integer finish = Math.min(right, splits[splitIndex + 1]);
            if (first >= finish || first == previous) {
                continue;
            }
            previous = first;
            Double sampleX = (first + finish) / 2.0 + 0.5;
            Double holeDistance = Math.sqrt(
                (sampleX - centerX) * (sampleX - centerX) + dy * dy
            );
            if (chartType == 'donut' && holeDistance < 60.0) {
                continue;
            }
            Double angle = Math.atan2(sampleX - centerX, centerY - sampleY);
            if (angle < 0) {
                angle += 6.283185307179586;
            }
            Double target = angle / 6.283185307179586 * doubleValue(total);
            Double boundary = 0;
            Integer colorIndex = 2;
            for (Integer valueIndex = 0; valueIndex < values.size(); valueIndex++) {
                boundary += doubleValue(values[valueIndex] == null ? 0 : values[valueIndex].abs());
                if (target < boundary || valueIndex == values.size() - 1) {
                    colorIndex = 2 + Math.mod(valueIndex, 6);
                    break;
                }
            }
            Integer spanStart = first;
            Integer spanEnd = finish;
            if (finish - first > 1) {
                row = paintSpan(row, spanStart, spanStart + 1, 8 + Math.mod(colorIndex - 2, 6));
                spanStart++;
                spanEnd--;
            }
            if (spanStart < spanEnd) {
                row = paintSpan(row, spanStart, spanEnd, colorIndex);
            }
            if (finish - first > 1) {
                row = paintSpan(row, finish - 1, finish, 8 + Math.mod(colorIndex - 2, 6));
            }
        }
        return row;
    }

    private static String paintSpan(String row, Integer start, Integer endExclusive, Integer colorIndex) {
        start = Math.max(0, start);
        endExclusive = Math.min(600, endExclusive);
        if (start >= endExclusive) {
            return row;
        }
        return row.substring(0, start * 2) + repeatByte(colorIndex, endExclusive - start)
            + row.substring(endExclusive * 2);
    }

    private static String repeatByte(Integer value, Integer count) {
        if (count <= 0) {
            return '';
        }
        return byteHex(value).repeat(count);
    }

    private static Integer floorToInt(Double value) {
        return Integer.valueOf(String.valueOf(Math.round(Math.floor(value))));
    }

    private static Integer ceilToInt(Double value) {
        return Integer.valueOf(String.valueOf(Math.round(Math.ceil(value))));
    }

    private static Integer floorToInt(Decimal value) {
        return floorToInt(doubleValue(value));
    }

    private static Integer ceilToInt(Decimal value) {
        return ceilToInt(doubleValue(value));
    }

    private static Double doubleValue(Decimal value) {
        return Double.valueOf(String.valueOf(value));
    }

    private class Deflater {
        String outputHex = '';
        private Long bitBuffer = 0;
        private Integer bitCount = 0;
        private Long adlerA = 1;
        private Long adlerB = 0;

        Deflater() {
            writeBits(1, 1);
            writeBits(1, 2);
        }

        void writeRow(String row) {
            writeRun(0, 1);
            Integer cursor = 0;
            Integer rowPixels = row.length() / 2;
            while (cursor < rowPixels) {
                String value = row.substring(cursor * 2, cursor * 2 + 2);
                Integer finish = cursor + 1;
                while (finish < rowPixels
                    && row.substring(finish * 2, finish * 2 + 2) == value) {
                    finish++;
                }
                writeRun(hexByte(value), finish - cursor);
                cursor = finish;
            }
        }

        private void writeRun(Integer value, Integer count) {
            adlerB = Math.mod(
                adlerB + count * adlerA + value * count * (count + 1) / 2,
                ADLER_MODULUS
            );
            adlerA = Math.mod(adlerA + count * value, ADLER_MODULUS);
            if (count == 1) {
                writeLiteral(value);
                return;
            }
            writeLiteral(value);
            Integer remaining = count - 1;
            while (remaining >= 3) {
                Integer matchLength = Math.min(258, remaining);
                Integer trailing = remaining - matchLength;
                if (trailing == 1 || trailing == 2) {
                    matchLength -= 3 - trailing;
                }
                writeMatch(matchLength);
                remaining -= matchLength;
            }
            while (remaining > 0) {
                writeLiteral(value);
                remaining--;
            }
        }

        private void writeMatch(Integer length) {
            Integer lengthCode = 0;
            for (Integer index = 0; index < LENGTH_BASE.size(); index++) {
                Integer extraBits = LENGTH_EXTRA[index];
                Integer maximumLength = LENGTH_BASE[index]
                    + (extraBits == 0 ? 0 : (1 << extraBits) - 1);
                if (length <= maximumLength) {
                    lengthCode = index;
                    break;
                }
            }
            Integer extra = length - LENGTH_BASE[lengthCode];
            writeFixedCode(257 + lengthCode);
            if (LENGTH_EXTRA[lengthCode] > 0) {
                writeBits(extra, LENGTH_EXTRA[lengthCode]);
            }
            writeBits(0, 5);
        }

        private void writeLiteral(Integer value) {
            if (value <= 143) {
                writeBits(reverseBits(48 + value, 8), 8);
            } else {
                writeBits(reverseBits(400 + value - 144, 9), 9);
            }
        }

        private void writeFixedCode(Integer symbol) {
            if (symbol <= 279) {
                writeBits(reverseBits(symbol - 256, 7), 7);
            } else {
                writeBits(reverseBits(192 + symbol - 280, 8), 8);
            }
        }

        private void writeBits(Integer value, Integer length) {
            Long mask = (1L << length) - 1;
            bitBuffer = bitBuffer | (((Long)value & mask) << bitCount);
            bitCount += length;
            while (bitCount >= 8) {
                outputHex += byteHex((Integer)(bitBuffer & 255));
                bitBuffer = bitBuffer >>> 8;
                bitCount -= 8;
            }
        }

        void finish() {
            writeFixedCode(256);
            if (bitCount > 0) {
                outputHex += byteHex((Integer)(bitBuffer & 255));
                bitBuffer = 0;
                bitCount = 0;
            }
        }

        Long adler() {
            return (adlerB << 16) | adlerA;
        }

        private Integer reverseBits(Integer value, Integer length) {
            Integer result = 0;
            for (Integer index = 0; index < length; index++) {
                result = (result << 1) | ((value >>> index) & 1);
            }
            return result;
        }

        private Integer hexByte(String value) {
            return hexValue(value.substring(0, 1)) * 16 + hexValue(value.substring(1, 2));
        }
    }

    private static String chunk(String chunkType, String dataHex) {
        String typeHex = EncodingUtil.convertToHex(Blob.valueOf(chunkType));
        Long checksum = 4294967295L;
        String checksumInput = typeHex + dataHex;
        for (Integer index = 0; index < checksumInput.length(); index += 2) {
            Integer value = hexValue(checksumInput.substring(index, index + 1)) * 16
                + hexValue(checksumInput.substring(index + 1, index + 2));
            Integer tableIndex = (Integer)((checksum ^ value) & 255);
            checksum = CRC_TABLE[tableIndex] ^ (checksum >>> 8);
        }
        checksum = checksum ^ 4294967295L;
        return wordHex(dataHex.length() / 2) + typeHex + dataHex + wordHex(checksum);
    }

    private static List<Long> buildCrcTable() {
        List<Long> table = new List<Long>();
        for (Integer index = 0; index < 256; index++) {
            Long value = index;
            for (Integer bit = 0; bit < 8; bit++) {
                value = Math.mod(value, 2) == 1
                    ? (3988292384L ^ (value >>> 1)) : (value >>> 1);
            }
            table.add(value);
        }
        return table;
    }

    private static String wordHex(Long value) {
        return byteHex((Integer)((value >>> 24) & 255))
            + byteHex((Integer)((value >>> 16) & 255))
            + byteHex((Integer)((value >>> 8) & 255))
            + byteHex((Integer)(value & 255));
    }

    private static String wordHex(Integer value) {
        return wordHex((Long)value);
    }

    private static String byteHex(Integer value) {
        String digits = '0123456789abcdef';
        return digits.substring(value >>> 4, (value >>> 4) + 1)
            + digits.substring(value & 15, (value & 15) + 1);
    }

    private static Integer hexValue(String digit) {
        return '0123456789abcdef'.indexOf(digit.toLowerCase());
    }
}
