// Fabrique exemples/pack-demo.zip à partir du dossier exemples/pack-demo.
import JSZip from 'jszip';
import { readFileSync, writeFileSync } from 'node:fs';
const zip = new JSZip();
zip.file('aventure.json', readFileSync('exemples/pack-demo/aventure.json'));
writeFileSync('exemples/pack-demo.zip', await zip.generateAsync({ type: 'nodebuffer' }));
console.log('exemples/pack-demo.zip');
