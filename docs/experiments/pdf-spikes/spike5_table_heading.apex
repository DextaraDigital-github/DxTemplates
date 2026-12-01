// SPIKE 5: does a long table repeat its heading row on every page? (t) as the product renders it today (plain thead + the product's row rule), (u) with -fs-table-paginate: paginate.
Id acc = [SELECT Id FROM Account ORDER BY CreatedDate DESC LIMIT 1].Id;
String rows = '';
for (Integer i = 1; i <= 120; i++) { rows += '<tr><td>' + i + '</td><td>Row text ' + i + '</td></tr>'; }
List<Attachment> out = new List<Attachment>();
for (List<String> v : new List<List<String>>{ new List<String>{ 't', '' }, new List<String>{ 'u', 'table { -fs-table-paginate: paginate; }' } }) {
    String html = '<html><head><style>@page { size: A4; margin: 40px; } tr { page-break-inside: avoid; page-break-after: auto; } ' + v[1] + ' td, th { border: 1px solid #333333; }</style></head><body>'
        + '<table width="100%"><thead><tr><th>HEADCOL</th><th>Description</th></tr></thead><tbody>' + rows + '</tbody></table></body></html>';
    out.add(new Attachment(Name = 'spike5 ' + v[0] + '.pdf', ParentId = acc, Body = Blob.toPdf(html)));
}
insert out;
System.debug('SPIKE5 ' + out[0].Id + ' ' + out[1].Id);
