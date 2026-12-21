// NOTE: a font that cannot be loaded (invalid OTF, missing file, no access) makes Blob.toPdf throw an UNCATCHABLE "PDF generation failed / Error accessing PDF resource", so a run with several cases dies at the first bad one. Run ONE case per execution (the results in the README came from one-case runs).
// SPIKE 5 tests 6 and 7: unsupported font formats (OTF/CFF, TTC, WOFF) and family-name rules. Each case: does the PDF embed a font program (FontFile2/FontFile3), and does Blob.toPdf throw?
Map<String, Id> ids = ZZFontSpike5.ids();
String log = '';
String body = '<p style="font-family:\'FAM\';font-size:20px">Hello 0123 sample</p>';
// --- test 6: formats (family name given as the font's own name)
String[][] fmts = new String[][]{ new String[]{'f_ttf_control', 'LibReg'}, new String[]{'f_fake_otf_OTTO', 'FakeOtf'}, new String[]{'f_woff', 'RealWoff'}, new String[]{'f_ttc_msgothic', 'MsGothicTtc'} };
for (String[] f : fmts) {
    String fam = f[1] == 'MsGothicTtc' ? 'MS Gothic' : 'Liberation Sans';
    log += ZZFontSpike5.render(f[0], ZZFontSpike5.face(fam, 'normal', 'normal', ZZFontSpike5.fileUrl(ids.get(f[1]))), body.replace('FAM', fam), true) + '\n';
}
// --- test 7: family-name rules, using Liberation Sans Regular (internal family 'Liberation Sans')
String u = ZZFontSpike5.fileUrl(ids.get('LibReg'));
log += ZZFontSpike5.render('n_exact', ZZFontSpike5.face('Liberation Sans', 'normal', 'normal', u), body.replace('FAM', 'Liberation Sans'), true) + '\n';
log += ZZFontSpike5.render('n_alias', ZZFontSpike5.face('Brand Font', 'normal', 'normal', u), body.replace('FAM', 'Brand Font'), true) + '\n';
log += ZZFontSpike5.render('n_case', ZZFontSpike5.face('liberation sans', 'normal', 'normal', u), body.replace('FAM', 'liberation sans'), true) + '\n';
log += ZZFontSpike5.render('n_decl_exact_use_alias', ZZFontSpike5.face('Liberation Sans', 'normal', 'normal', u), body.replace('FAM', 'Brand Font'), true) + '\n';
log += ZZFontSpike5.render('n_decl_alias_use_exact', ZZFontSpike5.face('Brand Font', 'normal', 'normal', u), body.replace('FAM', 'Liberation Sans'), true) + '\n';
// Arial Narrow file: name ID 1 = 'Arial Narrow', name ID 16 (typographic family) = 'Arial'
String un = ZZFontSpike5.fileUrl(ids.get('ArialNarrow'));
log += ZZFontSpike5.render('n_narrow_id1', ZZFontSpike5.face('Arial Narrow', 'normal', 'normal', un), body.replace('FAM', 'Arial Narrow'), true) + '\n';
log += ZZFontSpike5.render('n_narrow_id16', ZZFontSpike5.face('Arial', 'normal', 'normal', un), body.replace('FAM', 'Arial'), true) + '\n';
System.debug(LoggingLevel.ERROR, 'SPIKE5LOG\n' + log);
