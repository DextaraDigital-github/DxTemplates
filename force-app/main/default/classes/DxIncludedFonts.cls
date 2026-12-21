// Code catalogue of the 8 font families bundled as static resources (DxFont_*.ttf).
public with sharing class DxIncludedFonts {
    public class Face {
        public String family;
        public String face;
        public Boolean isBold;
        public Boolean isItalic;
        public String resourceName;
        public Long fileSize;
    }

    private static final List<Face> ALL_FACES = buildCatalogue();
    private static final Set<String> INCLUDED_LOWER = buildIncludedLower();

    private static List<Face> buildCatalogue() {
        List<Face> faces = new List<Face>();
        addFamily(faces, 'Lato', 'DxFont_Lato', 656568L, 656544L, 722900L, 698364L);
        addFamily(faces, 'Merriweather', 'DxFont_Merriweather', 282844L, 282608L, 272256L, 272088L);
        addFamily(faces, 'Montserrat', 'DxFont_Montserrat', 445928L, 454864L, 449764L, 460160L);
        addFamily(faces, 'Open Sans', 'DxFont_OpenSans', 147528L, 147264L, 153256L, 153308L);
        addFamily(faces, 'Playfair Display', 'DxFont_PlayfairDisplay', 210208L, 213592L, 213028L, 215008L);
        addFamily(faces, 'Roboto', 'DxFont_Roboto', 396752L, 398984L, 416260L, 419096L);
        addFamily(faces, 'Roboto Mono', 'DxFont_RobotoMono', 125748L, 126680L, 138512L, 135992L);
        addFamily(faces, 'Source Serif 4', 'DxFont_SourceSerif', 261868L, 271568L, 187808L, 191832L);
        return faces;
    }

    private static void addFamily(
        List<Face> target,
        String family,
        String prefix,
        Long regularSize,
        Long boldSize,
        Long italicSize,
        Long boldItalicSize
    ) {
        target.add(newFace(family, 'Regular', false, false, prefix + '_Regular', regularSize));
        target.add(newFace(family, 'Bold', true, false, prefix + '_Bold', boldSize));
        target.add(newFace(family, 'Italic', false, true, prefix + '_Italic', italicSize));
        target.add(newFace(family, 'Bold Italic', true, true, prefix + '_BoldItalic', boldItalicSize));
    }

    private static Face newFace(
        String family,
        String face,
        Boolean isBold,
        Boolean isItalic,
        String resourceName,
        Long fileSize
    ) {
        Face f = new Face();
        f.family = family;
        f.face = face;
        f.isBold = isBold;
        f.isItalic = isItalic;
        f.resourceName = resourceName;
        f.fileSize = fileSize;
        return f;
    }

    private static Set<String> buildIncludedLower() {
        Set<String> names = new Set<String>();
        for (Face f : ALL_FACES) {
            names.add(f.family.toLowerCase());
        }
        return names;
    }

    public static List<Face> all() {
        return new List<Face>(ALL_FACES);
    }

    public static List<Face> forFamilies(Set<String> names) {
        List<Face> result = new List<Face>();
        if (names == null || names.isEmpty()) {
            return result;
        }
        Set<String> lowerNames = new Set<String>();
        for (String name : names) {
            if (String.isNotBlank(name)) {
                lowerNames.add(name.trim().toLowerCase());
            }
        }
        if (lowerNames.isEmpty()) {
            return result;
        }
        for (Face f : ALL_FACES) {
            if (lowerNames.contains(f.family.toLowerCase())) {
                result.add(f);
            }
        }
        return result;
    }

    public static Boolean isIncluded(String family) {
        if (String.isBlank(family)) {
            return false;
        }
        return INCLUDED_LOWER.contains(family.trim().toLowerCase());
    }
}
