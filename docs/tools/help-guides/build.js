// Builds all guides: DOCX_PATH=<folder containing node_modules/docx> node docs/tools/help-guides/build.js
const fs = require('fs');
const path = require('path');
const { write, stats } = require('./lib');

const outDir = path.join(__dirname, '..', '..', 'product', 'help-new');
fs.mkdirSync(outDir, { recursive: true });
const dir = path.join(__dirname, 'guides');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort();
const shots = [];
(async () => {
    for (const f of files) {
        const guide = require(path.join(dir, f));
        await write(guide, outDir);
        shots.push(...guide.shots);
        console.log(guide.file, JSON.stringify(stats(guide)));
    }
    fs.writeFileSync(path.join(outDir, 'screenshot-list-sections.json'), JSON.stringify(shots, null, 2));
    console.log('screenshots total', shots.length);
})();
