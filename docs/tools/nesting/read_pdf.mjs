import { execFileSync } from 'node:child_process';
import { readFile, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const attachmentId = process.argv[2];
const moduleRoot = process.env.PDFJS_MODULE_DIR;
if (!/^00P[a-zA-Z0-9]{12,15}$/.test(attachmentId || '') || !moduleRoot) {
  throw new Error('Usage: set PDFJS_MODULE_DIR and pass the Attachment id.');
}

const pdfjs = await import(pathToFileURL(join(moduleRoot, 'pdfjs-dist', 'legacy', 'build', 'pdf.mjs')).href);
const pdfName = `zz-nest-pdf-${process.pid}.pdf`;
const pdfPath = join(tmpdir(), pdfName);
try {
  execFileSync('cmd.exe', ['/d', '/s', '/c', `sf api request rest /services/data/v61.0/sobjects/Attachment/${attachmentId}/Body --target-org dxtemplates-canvas-30d --stream-to-file ${pdfName}`], {
    encoding: 'utf8',
    windowsHide: true,
    cwd: tmpdir()
  });
} catch {
  throw new Error('Unable to download the Attachment through the authenticated sf CLI.');
}
try {
  const bytes = new Uint8Array(await readFile(pdfPath));
  const byteLength = bytes.byteLength;
  const pdf = await pdfjs.getDocument({ data: bytes, useSystemFonts: true }).promise;
  const pages = [];
  const imageOps = new Set([
    pdfjs.OPS.paintImageXObject,
    pdfjs.OPS.paintJpegXObject,
    pdfjs.OPS.paintInlineImageXObject,
    pdfjs.OPS.paintImageMaskXObject,
    pdfjs.OPS.paintImageMaskXObjectGroup,
    pdfjs.OPS.paintImageXObjectRepeat
  ]);
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const operators = await page.getOperatorList();
    pages.push({
      page: pageNumber,
      view: page.view,
      imageOperatorCount: operators.fnArray.filter((fn) => imageOps.has(fn)).length,
      text: content.items.map((item) => item.str).filter(Boolean).join(' ')
    });
  }
  console.log(JSON.stringify({ attachmentId, bytes: byteLength, pageCount: pdf.numPages, pages }, null, 2));
} finally {
  await unlink(pdfPath).catch(() => {});
}
