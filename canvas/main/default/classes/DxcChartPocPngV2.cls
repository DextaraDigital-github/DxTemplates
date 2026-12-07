public without sharing class DxcChartPocPngV2 {
    public static Integer lastCpuMs { get; private set; }
    public static Integer lastPngBytes { get; private set; }

    private static final String PALETTE =
        'ffffff888888007cba' + 'c2393461bd4fefb21e' + '9050e9ff5b00'
        + '80bedce19c9ab0dea7f7d98fc8a7f4ffad80'
        + 'bcbcbc7c7c7c222222' // 14 to 16: text shades
        + '55a8d1aad3e8ffffffd67b78ebbdbbffffff4c8940375631222222ab821f665221222222b58af0dac5f8ffffffff9255ffc8aaffffff'; // 17 to 34: text on the six slice colours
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

    public static Blob chart(String chartType, List<Decimal> values) {
        return chart(chartType, values, false);
    }

    public static Blob chart(String chartType, List<Decimal> values, Boolean withLabels) {
        Integer startCpu = Limits.getCpuTime();
        Integer width = 600;
        Integer height = 360;
        Decimal total = 0;
        Decimal maximum = 0;
        for (Decimal value : values) {
            Decimal positiveValue = value == null ? 0 : value.abs();
            total += positiveValue;
            maximum = Math.max(maximum, positiveValue);
        }
        if (total == 0) {
            total = 1;
            maximum = 1;
        }

        Deflater encoder = new Deflater();
        List<DxcChartPocText.Label> labels = withLabels
            ? labelsFor(chartType, values, total) : new List<DxcChartPocText.Label>();
        for (Integer y = 0; y < height; y++) {
            String row = repeatByte(0, width);
            if (chartType == 'pie' || chartType == 'donut') {
                row = pieRow(chartType, y, values, total, width);
            } else if (chartType == 'gauge') {
                row = gaugeRow(y, values, maximum, width);
            } else {
                row = lineRow(y, values, maximum, width);
            }
            if (!labels.isEmpty()) {
                row = DxcChartPocText.paint(row, y, labels);
            }
            encoder.writeRow(row);
        }
        encoder.finish();

        String pngHex = '89504e470d0a1a0a';
        pngHex += chunk('IHDR', wordHex(width) + wordHex(height) + '0803000000');
        pngHex += chunk('PLTE', PALETTE);
        pngHex += chunk('IDAT', '7801' + encoder.outputHex + wordHex(encoder.adler()));
        pngHex += chunk('IEND', '');
        Blob result = EncodingUtil.convertFromHex(pngHex);
        lastCpuMs = Limits.getCpuTime() - startCpu;
        lastPngBytes = result.size();
        return result;
    }

    private static List<DxcChartPocText.Label> labelsFor(String chartType, List<Decimal> values, Decimal total) {
        List<DxcChartPocText.Label> labels = new List<DxcChartPocText.Label>();
        if (chartType == 'gauge' && values.size() > 1 && values[1] != null && values[1] != 0) {
            Decimal target = values[1].abs();
            Decimal actual = values[0] == null ? 0 : values[0].abs();
            labels.add(new DxcChartPocText.Label(183, 306, '0'));
            labels.add(new DxcChartPocText.Label(417, 306, DxcChartPocText.compact(target)));
            labels.add(new DxcChartPocText.Label(300, 217, DxcChartPocText.compact(target / 2)));
            labels.add(new DxcChartPocText.Label(300, 262, String.valueOf((actual * 100 / target).setScale(0)) + '%'));
            labels.add(new DxcChartPocText.Label(300, 330, actual.setScale(0).format()));
        } else if (chartType == 'pie' || chartType == 'donut') {
            Double before = 0;
            Integer slice = -1;
            for (Decimal rawValue : values) {
                slice++;
                Double value = doubleValue(rawValue == null ? 0 : rawValue.abs());
                Double share = value / doubleValue(total);
                Double start = before / doubleValue(total) * 6.283185307179586;
                Double angle = (before + value / 2) / doubleValue(total) * 6.283185307179586;
                before += value;
                if (share < 0.03) {
                    continue;
                }
                String percent = String.valueOf(Math.round(share * 100)) + '%';
                DxcChartPocText.Label inside = labelInside(
                    percent, start, (Double) (share * 6.283185307179586), angle, chartType == 'donut' ? 60 : 0, Math.mod(slice, 6)
                );
                if (inside != null) {
                    labels.add(inside);
                    continue;
                }
                Double x = 300 + Math.sin(angle) * (146 + DxcChartPocText.width(percent) / 2);
                Double y = 180 - Math.cos(angle) * 160;
                labels.add(new DxcChartPocText.Label(Math.round(x), Math.round(y), percent));
            }
            if (chartType == 'donut') {
                labels.add(new DxcChartPocText.Label(300, 180, DxcChartPocText.compact(total)));
            }
        }
        return labels;
    }

    // A label that fits wholly on its slice (all four corners of the text), or null to place it outside.
    private static DxcChartPocText.Label labelInside(
        String text, Double start, Double sweep, Double middle, Integer innerRadius, Integer colour
    ) {
        Double halfWidth = (DxcChartPocText.width(text) - 3) / 2.0;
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
                return new DxcChartPocText.Label(Math.round(x), Math.round(y) + 2, text, DxcChartPocText.ON_SLICE[colour]);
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

    private static String gaugeRow(Integer y, List<Decimal> values, Decimal maximum, Integer width) {
        Double centerX = 300.0;
        Double centerY = 282.0;
        Double sampleY = y + 0.5;
        Double dy = centerY - sampleY;
        if (dy < 0 || dy > 135.0) {
            return repeatByte(0, width);
        }
        Double outerExtent = Math.sqrt(Math.max(0, 135.0 * 135.0 - dy * dy));
        Double innerExtent = dy < 99.0 ? Math.sqrt(99.0 * 99.0 - dy * dy) : 0;
        Integer outerLeft = ceilToInt(centerX - outerExtent - 0.5);
        Integer outerRight = floorToInt(centerX + outerExtent - 0.5) + 1;
        Integer innerLeft = innerExtent > 0 ? ceilToInt(centerX - innerExtent - 0.5) : 300;
        Integer innerRight = innerExtent > 0 ? floorToInt(centerX + innerExtent - 0.5) + 1 : 300;
        Decimal progress = values.size() > 0 && values[0] != null && maximum > 0
            ? Math.min(1, values[0].abs() / maximum) : 0;
        Integer threshold = 0;
        if (progress >= 1) {
            threshold = width;
        } else if (progress > 0) {
            Double angle = (1.0 - doubleValue(progress)) * 3.141592653589793;
            Double crossingX = centerX;
            if (Math.abs(Math.tan(angle)) > 0.000001) {
                crossingX += dy / Math.tan(angle);
            }
            threshold = ceilToInt(crossingX - 0.5);
        }
        String row = repeatByte(0, width);
        if (innerExtent > 0) {
            row = paintGaugeBand(row, outerLeft, innerLeft, threshold, width);
            row = paintGaugeBand(row, innerRight, outerRight, threshold, width);
        } else {
            row = paintGaugeBand(row, outerLeft, outerRight, threshold, width);
        }
        return row;
    }

    private static String paintGaugeBand(
        String row, Integer start, Integer endExclusive, Integer threshold, Integer width
    ) {
        start = Math.max(0, Math.min(width, start));
        endExclusive = Math.max(0, Math.min(width, endExclusive));
        if (start >= endExclusive) {
            return row;
        }
        Integer split = Math.max(start, Math.min(endExclusive, threshold));
        row = paintSpan(row, start, split, 2);
        row = paintSpan(row, split, endExclusive, 1);
        if (endExclusive - start > 1) {
            if (split > start) {
                row = paintSpan(row, start, start + 1, 8);
            }
            if (split >= endExclusive) {
                row = paintSpan(row, endExclusive - 1, endExclusive, 8);
            }
        }
        return row;
    }

    private static String lineRow(Integer y, List<Decimal> values, Decimal maximum, Integer width) {
        String row = repeatByte(0, width);
        if (y == 303) {
            row = paintSpan(row, 42, 560, 1);
        }
        row = paintSpan(row, 42, 43, 1);
        if (y == 303) {
            return row;
        }
        if (values.isEmpty() || maximum == 0) {
            return row;
        }
        Integer top = 36;
        Integer bottom = 303;
        Integer plotWidth = 516;
        List<Integer> pointX = new List<Integer>();
        List<Integer> pointY = new List<Integer>();
        for (Integer index = 0; index < values.size(); index++) {
            Integer px = values.size() == 1
                ? 42 + plotWidth / 2
                : 42 + Integer.valueOf(String.valueOf(Math.round(
                    index * plotWidth / doubleValue(values.size() - 1)
                )));
            Decimal value = values[index] == null ? 0 : values[index].abs();
            Integer py = bottom - Integer.valueOf(String.valueOf(Math.round(
                doubleValue(value / maximum) * (bottom - top)
            )));
            pointX.add(px);
            pointY.add(py);
        }
        for (Integer index = 0; index < pointX.size() - 1; index++) {
            Integer x0 = pointX[index];
            Integer x1 = pointX[index + 1];
            Integer y0 = pointY[index];
            Integer y1 = pointY[index + 1];
            Integer dx = x1 - x0;
            Integer dy = y1 - y0;
            Integer lowX = Math.min(x0, x1) - 4;
            Integer highX = Math.max(x0, x1) + 5;
            Integer colorIndex = 2;
            if (Math.abs(y - y0) > 4 && Math.abs(y - y1) > 4
                && (y < Math.min(y0, y1) - 4 || y > Math.max(y0, y1) + 4)) {
                continue;
            }
            Double center;
            Double halfWidth;
            if (dy == 0) {
                if (Math.abs(y - y0) > 3) {
                    continue;
                }
                center = (x0 + x1) / 2.0;
                halfWidth = Math.abs(dx) / 2.0 + 3;
            } else {
                center = x0 + (y - y0) * doubleValue(dx) / doubleValue(dy);
                Double length = Math.sqrt(doubleValue(dx * dx + dy * dy));
                halfWidth = 3.0 * length / Math.abs(doubleValue(dy));
            }
            Integer first = Math.max(lowX, floorToInt(center - halfWidth));
            Integer finish = Math.min(highX, ceilToInt(center + halfWidth) + 1);
            row = paintSpan(row, first, finish, colorIndex);
            if (finish - first > 1) {
                Integer edgeColor = 8;
                row = paintSpan(row, first, first + 1, edgeColor);
                row = paintSpan(row, finish - 1, finish, edgeColor);
            }
        }
        for (Integer index = 0; index < pointX.size(); index++) {
            Integer offsetY = y - pointY[index];
            if (Math.abs(offsetY) > 6) {
                continue;
            }
            Integer extent = floorToInt(Math.sqrt(36.0 - offsetY * offsetY));
            row = paintSpan(row, pointX[index] - extent, pointX[index] + extent + 1, 2);
            if (extent > 0) {
                row = paintSpan(row, pointX[index] - extent, pointX[index] - extent + 1, 8);
                row = paintSpan(row, pointX[index] + extent, pointX[index] + extent + 1, 8);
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

    private static Integer floorToInt(Decimal value) {
        return floorToInt(doubleValue(value));
    }

    private static Integer ceilToInt(Double value) {
        return Integer.valueOf(String.valueOf(Math.round(Math.ceil(value))));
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

    public static Blob probe() {
        Integer width = 80;
        Integer height = 40;
        String rawHex = '';
        Long adlerA = 1;
        Long adlerB = 0;
        for (Integer y = 0; y < height; y++) {
            rawHex += '00';
            adlerA = Math.mod(adlerA, ADLER_MODULUS);
            adlerB = Math.mod(adlerB + adlerA, ADLER_MODULUS);
            for (Integer x = 0; x < width; x++) {
                Integer pixel = Math.mod(x * 3 + y * 5, 256);
                rawHex += byteHex(pixel);
                adlerA = Math.mod(adlerA + pixel, ADLER_MODULUS);
                adlerB = Math.mod(adlerB + adlerA, ADLER_MODULUS);
            }
        }
        String compressed = '7801';
        Integer byteLength = rawHex.length() / 2;
        Integer position = 0;
        while (position < byteLength) {
            Integer blockLength = Math.min(65535, byteLength - position);
            Boolean lastBlock = position + blockLength == byteLength;
            compressed += lastBlock ? '01' : '00';
            compressed += byteHex(Math.mod(blockLength, 256));
            compressed += byteHex(blockLength >>> 8);
            Integer inverseLength = 65535 - blockLength;
            compressed += byteHex(Math.mod(inverseLength, 256));
            compressed += byteHex(inverseLength >>> 8);
            compressed += rawHex.substring(position * 2, (position + blockLength) * 2);
            position += blockLength;
        }
        compressed += wordHex((adlerB << 16) | adlerA);
        String pngHex = '89504e470d0a1a0a';
        pngHex += chunk('IHDR', wordHex(width) + wordHex(height) + '0800000000');
        pngHex += chunk('IDAT', compressed);
        pngHex += chunk('IEND', '');
        return EncodingUtil.convertFromHex(pngHex);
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
