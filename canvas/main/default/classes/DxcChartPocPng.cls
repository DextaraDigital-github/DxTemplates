public without sharing class DxcChartPocPng {
    public static Blob chart(String chartType, List<Decimal> values) {
        Integer width = 200;
        Integer height = 120;
        Decimal total = 0;
        Decimal maximum = 0;
        for (Decimal value : values) {
            Decimal positiveValue = value == null ? 0 : value.abs();
            total += positiveValue;
            if (positiveValue > maximum) {
                maximum = positiveValue;
            }
        }
        if (total == 0) {
            total = 1;
            maximum = 1;
        }
        String rawHex = '';
        Long adlerA = 1;
        Long adlerB = 0;
        for (Integer y = 0; y < height; y++) {
            rawHex += '00';
            adlerA = Math.mod(adlerA, 65521);
            adlerB = Math.mod(adlerB + adlerA, 65521);
            for (Integer x = 0; x < width; x += 2) {
                Integer first = chartPixel(chartType, x, y, values, total, maximum);
                Integer second = chartPixel(chartType, x + 1, y, values, total, maximum);
                Integer packed = (first << 4) | second;
                rawHex += byteHex(packed);
                adlerA = Math.mod(adlerA + packed, 65521);
                adlerB = Math.mod(adlerB + adlerA, 65521);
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
        String palette = 'ffffff888888007cba'
            + 'c2393461bd4fefb21e'
            + '9050e9ff5b00'
            + '1589ee4bca81'
            + '706e6b';
        String pngHex = '89504e470d0a1a0a';
        pngHex += chunk('IHDR', wordHex(width) + wordHex(height) + '0403000000');
        pngHex += chunk('PLTE', palette);
        pngHex += chunk('IDAT', compressed);
        pngHex += chunk('IEND', '');
        return EncodingUtil.convertFromHex(pngHex);
    }

    private static Integer chartPixel(
        String chartType,
        Integer x,
        Integer y,
        List<Decimal> values,
        Decimal total,
        Decimal maximum
    ) {
        if (chartType == 'line') {
            if (y == 101 && x >= 14 && x <= 186) {
                return 1;
            }
            if (x == 14 && y >= 12 && y <= 101) {
                return 1;
            }
            if (values.size() < 2 || maximum == 0 || x < 14 || x > 186 || y < 12 || y > 101) {
                return 0;
            }
            Decimal relativeX = (x - 14) * (values.size() - 1) / 172;
            Integer segment = Math.min(values.size() - 2, Integer.valueOf(String.valueOf(relativeX)));
            Decimal fraction = relativeX - segment;
            Decimal left = values[segment] == null ? 0 : values[segment].abs();
            Decimal right = values[segment + 1] == null ? 0 : values[segment + 1].abs();
            Decimal valueAtX = left + (right - left) * fraction;
            Integer lineY = 101 - Integer.valueOf(String.valueOf(Math.round(valueAtX * 78 / maximum)));
            return Math.abs(y - lineY) <= 1 ? 2 + Math.mod(segment, 4) : 0;
        }
        if (chartType == 'gauge') {
            Integer dx = x - 100;
            Integer dy = 94 - y;
            Integer radiusSquared = dx * dx + dy * dy;
            if (dy < 0 || radiusSquared < 33 * 33 || radiusSquared > 45 * 45) {
                return 0;
            }
            Double angle = Math.atan2(dy, dx);
            Double position = angle / 3.141592653589793;
            Decimal progress = values.size() > 0 && values[0] != null ? values[0].abs() / maximum : 0;
            return position <= progress ? 3 : 1;
        }

        Integer centerX = 100;
        Integer centerY = 60;
        Integer dx = x - centerX;
        Integer dy = centerY - y;
        Integer radiusSquared = dx * dx + dy * dy;
        if (radiusSquared > 46 * 46 || (chartType == 'donut' && radiusSquared < 20 * 20)) {
            return 0;
        }
        Double angle = Math.atan2(dy, dx);
        if (angle < 0) {
            angle += 6.283185307179586;
        }
        Decimal anglePosition = Decimal.valueOf(String.valueOf(angle / 6.283185307179586));
        Decimal target = anglePosition * total;
        Decimal cumulative = 0;
        for (Integer index = 0; index < values.size(); index++) {
            cumulative += values[index] == null ? 0 : values[index].abs();
            if (target <= cumulative || index == values.size() - 1) {
                return 2 + Math.mod(index, 6);
            }
        }
        return 2;
    }

    public static Blob probe() {
        Integer width = 80;
        Integer height = 40;
        String rawHex = '';
        Long adlerA = 1;
        Long adlerB = 0;
        for (Integer y = 0; y < height; y++) {
            rawHex += '00';
            adlerA = Math.mod(adlerA, 65521);
            adlerB = Math.mod(adlerB + adlerA, 65521);
            for (Integer x = 0; x < width; x++) {
                Integer pixel = Math.mod(x * 3 + y * 5, 256);
                rawHex += byteHex(pixel);
                adlerA = Math.mod(adlerA + pixel, 65521);
                adlerB = Math.mod(adlerB + adlerA, 65521);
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
            Integer start = position * 2;
            Integer finish = (position + blockLength) * 2;
            compressed += rawHex.substring(start, finish);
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
        String checksumInput = typeHex + dataHex;
        Long checksum = 4294967295L;
        for (Integer index = 0; index < checksumInput.length(); index += 2) {
            Integer value = hexValue(checksumInput.substring(index, index + 1)) * 16
                + hexValue(checksumInput.substring(index + 1, index + 2));
            checksum = checksum ^ value;
            for (Integer bit = 0; bit < 8; bit++) {
                checksum = Math.mod(checksum, 2) == 1 ? (3988292384L ^ (checksum >>> 1)) : (checksum >>> 1);
            }
        }
        checksum = checksum ^ 4294967295L;
        return wordHex(dataHex.length() / 2) + typeHex + dataHex + wordHex(checksum);
    }

    private static String wordHex(Long value) {
        return byteHex((Integer) ((value >>> 24) & 255))
            + byteHex((Integer) ((value >>> 16) & 255))
            + byteHex((Integer) ((value >>> 8) & 255))
            + byteHex((Integer) (value & 255));
    }

    private static String wordHex(Integer value) {
        return wordHex((Long) value);
    }

    private static String byteHex(Integer value) {
        String digits = '0123456789abcdef';
        return digits.substring(value >>> 4, (value >>> 4) + 1) + digits.substring(value & 15, (value & 15) + 1);
    }

    private static Integer hexValue(String digit) {
        return '0123456789abcdef'.indexOf(digit.toLowerCase());
    }
}
