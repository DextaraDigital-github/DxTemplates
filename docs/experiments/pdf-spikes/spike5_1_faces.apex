// SPIKE 5 tests 1, 3 and 4: four-face family, unused faces, duplicate declarations. Runs through the throwaway class ZZFontSpike5 (namespaced scratch org = packaged-code simulation).
// Fonts: Files titled ZZF5_* (uploaded with `sf data create file`). PDFs are saved as ContentVersion ZZF5_pdf_<label> and inspected offline with inspect_pdf.mjs.
Map<String, Id> ids = ZZFontSpike5.ids();
String fam = 'Liberation Sans';
String r = ZZFontSpike5.face(fam, 'normal', 'normal', ZZFontSpike5.fileUrl(ids.get('LibReg')));
String b = ZZFontSpike5.face(fam, 'bold', 'normal', ZZFontSpike5.fileUrl(ids.get('LibBold')));
String i = ZZFontSpike5.face(fam, 'normal', 'italic', ZZFontSpike5.fileUrl(ids.get('LibIta')));
String bi = ZZFontSpike5.face(fam, 'bold', 'italic', ZZFontSpike5.fileUrl(ids.get('LibBI')));
String body4 = '<p>Regular text 0123</p><p><b>Bold text 0123</b></p><p><i>Italic text 0123</i></p><p><b><i>Bold italic text 0123</i></b></p>';
String log = '';
log += ZZFontSpike5.render('t1_four_faces', r + b + i + bi, body4, true) + '\n';
log += ZZFontSpike5.render('t1b_italic_not_declared', r + b, body4, true) + '\n';
log += ZZFontSpike5.render('t1c_no_custom_fonts', '', body4, true) + '\n';
log += ZZFontSpike5.render('t3_unused_declared', r + b + i + bi, '<p>Regular text only 0123</p>', true) + '\n';
log += ZZFontSpike5.render('t3_dupe_same', r + r, '<p>Regular text only 0123</p>', true) + '\n';
log += ZZFontSpike5.render('t3_regular_only', r, '<p>Regular text only 0123</p>', true) + '\n';
log += ZZFontSpike5.render('t3_used_many', r, '<p>One</p><p>Two <span>three</span></p><div>four</div>', true) + '\n';
System.debug(LoggingLevel.ERROR, 'SPIKE5LOG\n' + log);
