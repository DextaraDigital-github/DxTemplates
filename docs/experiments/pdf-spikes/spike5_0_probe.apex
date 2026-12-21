// SPIKE 5 probe: which detail of the @font-face / body CSS made the first run embed nothing?
Map<String, Id> ids = ZZFontSpike5.ids();
String u = ZZFontSpike5.fileUrl(ids.get('LibReg'));
String fs = ZZFontSpike5.FS;
String log = '';
String ff = '@font-face{font-family:"Liberation Sans";src:url("' + u + '");' + fs + '}';
log += ZZFontSpike5.render('p_a_class_p', ff + 'p.zz{font-family:"Liberation Sans";font-size:22px;}', '<p class="zz">Hello 0123</p>', false) + '\n';
log += ZZFontSpike5.render('p_b_body_inherit', ff + 'body{font-family:"Liberation Sans";}', '<p>Hello 0123</p>', false) + '\n';
log += ZZFontSpike5.render('p_c_weight_style', '@font-face{font-family:"Liberation Sans";font-weight:normal;font-style:normal;src:url("' + u + '");' + fs + '}p.zz{font-family:"Liberation Sans";}', '<p class="zz">Hello 0123</p>', false) + '\n';
log += ZZFontSpike5.render('p_d_weight_only', '@font-face{font-family:"Liberation Sans";font-weight:normal;src:url("' + u + '");' + fs + '}p.zz{font-family:"Liberation Sans";}', '<p class="zz">Hello 0123</p>', false) + '\n';
System.debug(LoggingLevel.ERROR, 'SPIKE5LOG\n' + log);
