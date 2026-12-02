# Header modes check on the real PDF (canvas dev org). For each of six cases (display mode x unique first page header) it writes the header JSON
# of the throwaway section, makes the PDF through the canvas preview code (two Apex runs), downloads it and prints, per page, whether the normal
# header band is painted (lavender #EEEEFF fill) and which images are drawn (width x height in pt). Needs: sf (alias below), node.
# Usage: powershell -File docs/tools/header-modes-pdf-check.ps1 [-Org dxtemplates-canvas-30d] [-HeaderSectionId a01h900000CryRDAAZ]
param([string]$Org = 'dxtemplates-canvas-30d', [string]$HeaderSectionId = 'a01h900000CryRDAAZ')
$d = Join-Path $env:TEMP 'hdrmodes'; New-Item -ItemType Directory -Force $d | Out-Null
$base = Get-Content (Join-Path $PSScriptRoot '..\experiments\canvas-poc\5_preview_any_template.apex') -Raw
$utf8 = New-Object Text.UTF8Encoding $false
$img  = '<p><img src=\"/sfc/servlet.shepherd/version/download/068h90000012e5jAAA\" style=\"max-height:100%; max-width:100%; width:80%;\"></p>'
$img2 = '<p><img src=\"/sfc/servlet.shepherd/version/download/068h90000012e5jAAA\" style=\"height:30px; width:auto;\"></p>'
function Run-Case($name, $mode, $unique) {
    $first = if ($unique) { '"1"' } else { 'null' }
    $cells = '{"value":"' + $img + '","indexvar":0,"key":"a:0"}'
    if ($unique) { $cells += ',{"value":"' + $img2 + '","indexvar":3,"key":"a:3"}' }
    $json = '{"sectionsCount":"1","sectionsFirstCount":' + $first + ',"displayOn":"' + $mode + '","sectionsContent":[' + $cells + ']}'
    # in an Apex string literal a backslash is written twice
    $apex = "DxCPQ__Document_Template_Section__c s = [SELECT Id FROM DxCPQ__Document_Template_Section__c WHERE Id='$HeaderSectionId']; s.DxCPQ__Section_Content__c = '" + $json.Replace('\', '\\') + "'; update s;"
    [IO.File]::WriteAllText("$d\m.apex", $apex, $utf8); sf apex run -o $Org -f "$d\m.apex" 2>&1 | Out-Null
    [IO.File]::WriteAllText("$d\p1.apex", $base, $utf8)
    $doc = [regex]::Match((sf apex run -o $Org -f "$d\p1.apex" 2>&1 | Out-String), 'TEMPLATEDOC (\w+)').Groups[1].Value
    [IO.File]::WriteAllText("$d\p2.apex", $base.Replace('String documentId = null;', "String documentId = '$doc';"), $utf8)
    $att = [regex]::Match((sf apex run -o $Org -f "$d\p2.apex" 2>&1 | Out-String), 'TEMPLATEPDF (\w+)').Groups[1].Value
    sf api request rest "/services/data/v62.0/sobjects/Attachment/$att/Body" -o $Org --stream-to-file "$d\$name.pdf" 2>&1 | Out-Null
}
$cases = @(@('c1','all',$false), @('c2','first',$false), @('c3','notFirst',$false), @('c4','first',$true), @('c5','notFirst',$true), @('c6','all',$true))
foreach ($c in $cases) { Run-Case $c[0] $c[1] $c[2] }
@'
const fs = require('fs'), z = require('zlib');
const dir = process.argv[2];
const label = { c1: 'all, no unique first', c2: 'first only, no unique', c3: 'not first, no unique', c4: 'first only, unique', c5: 'not first, unique', c6: 'all, unique first' };
for (const n of Object.keys(label)) {
  const b = fs.readFileSync(dir + '/' + n + '.pdf'), s = b.toString('latin1'), re = /stream\r?\n/g; let m, p = 0; const out = [];
  while ((m = re.exec(s))) {
    const st = m.index + m[0].length, en = s.indexOf('endstream', st); let t;
    try { t = z.inflateSync(b.subarray(st, en)).toString('latin1'); } catch (e) { continue; }
    if (!/ Do/.test(t)) { continue; }
    p++;
    const imgs = (t.match(/q [\d. -]+ cm \/img\d+ Do/g) || []).filter(x => !/ 600 0 0 600/.test(x)).map(x => x.split(' ').slice(1, 5).join(' '));
    out.push('p' + p + ': band=' + /0\.93333 0\.93333 1 rg/.test(t) + ' images=[' + imgs.join(' | ') + ']');
  }
  console.log(n + ' ' + label[n] + '\n  ' + out.join('\n  '));
}
'@ | Set-Content "$d\an.js" -Encoding ascii
node "$d\an.js" ($d.Replace('\', '/'))
