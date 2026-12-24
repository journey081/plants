#!/usr/bin/env node
/* Checks for the inventory label printer. Run from the repo root: node tests/test_labels.js [outdir]
   Verifies plant data, multi-copy expansion, start offset pagination, and PDF page size.
   Created with AI assistance for Journey018. */
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
require(path.join(root, 'assets/qrcode-bundle.js'));
const L = require(path.join(root, 'assets/label-pdf.js'));
global.window = global;
require(path.join(root, 'assets/plants-data.js'));
const plants = global.PLANTS_DATA;
const outDir = process.argv[2] || path.join(root, 'tests', 'output');
fs.mkdirSync(outDir, { recursive: true });

let failures = 0;
function check(name, cond, detail) {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? ' :: ' + detail : ''));
  if (!cond) failures++;
}
function pageCount(bytes) { return (Buffer.from(bytes).toString('latin1').match(/\/Type \/Page\b/g) || []).length; }
function mediaBox(bytes) { const m = Buffer.from(bytes).toString('latin1').match(/\/MediaBox \[([^\]]+)\]/); return m ? m[1].trim() : null; }

const dirs = fs.readdirSync(root).filter(d => fs.existsSync(path.join(root, d, 'index.html')) && fs.readdirSync(path.join(root, d)).some(f => f.endsWith('.pdf')));
check('plants-data has 51 plants', plants.length === 51, plants.length);
check('plants-data matches the plant page folders', JSON.stringify(plants.map(p => p.slug).sort()) === JSON.stringify(dirs.sort()), dirs.length);
check('every plant has common + scientific name', plants.every(p => p.common && p.sci));
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
check('index has search and filters', /id="q"/.test(index) && /id="f-pets"/.test(index) && /id="reset"/.test(index));
check('index links to inventory', /href="inventory\/"/.test(index));
check('index cards carry filter data', (index.match(/data-slug="/g) || []).length === 51);

const byName = plants.slice().sort((a, b) => a.common.toLowerCase().localeCompare(b.common.toLowerCase()) || a.slug.localeCompare(b.slug));

// 1) one of each
const one = {}; byName.forEach(p => one[p.slug] = 1);
let labels = L.expandLabels(byName, one);
let r = L.buildPdf(labels, { startAt: 1 });
fs.writeFileSync(path.join(outDir, 'all51.pdf'), Buffer.from(r.bytes));
fs.writeFileSync(path.join(outDir, 'all51.expected.txt'), labels.map(p => L.plantUrl(p.slug)).join('\n') + '\n');
check('all-51 PDF is one Letter page', r.labels === 51 && pageCount(r.bytes) === 1 && mediaBox(r.bytes) === '0 0 612 792', mediaBox(r.bytes));
check('all-51 PDF has no text overflow', r.overflows.length === 0, r.overflows.join(','));
check('PDF is vector (no image XObjects)', !Buffer.from(r.bytes).toString('latin1').includes('/Subtype /Image'));

// 2) sample multi-copy inventory with start offset 7
const sample = { 'zz-plant': 3, 'golden-pothos': 2, 'giant-white-bird-of-paradise': 5, 'albion-strawberry': 4,
  'pink-allusion-arrowhead-vine': 2, 'wire-vine': 1, 'sinbad-begonia': 2, 'butterfly-milkweed': 0,
  'variegated-arrowhead-vine': 3, 'sprengers-asparagus-fern': 2, 'royal-royce-strawberry': 4, 'marble-queen-pothos': 2,
  'lobed-birds-nest-fern': 3, 'texas-1015y-onion': 6, 'swedish-ivy': 2, 'white-maypop': 1, 'lemon-button-fern': 2,
  'tree-philodendron': 1, 'variegated-swedish-ivy': 3, 'silver-inch-plant': 2, 'san-marzano-tomato': 4, 'english-ivy': 2,
  'purple-heart': 3, 'spider-plant': 2, 'ti-plant': 1, 'brasil-philodendron': 2, 'habanero-pepper': 5, 'rosemary': 3,
  'yellow-pear-tomato': 4, 'autumn-fern': 2, 'carolina-jessamine': 1, 'dragon-tail': 2, 'mother-of-thousands': 3 };
labels = L.expandLabels(byName, sample);
const total = Object.values(sample).reduce((a, b) => a + b, 0);
r = L.buildPdf(labels, { startAt: 7 });
fs.writeFileSync(path.join(outDir, 'sample-multi-start7.pdf'), Buffer.from(r.bytes));
fs.writeFileSync(path.join(outDir, 'sample-multi-start7.expected.txt'), labels.map(p => L.plantUrl(p.slug)).join('\n') + '\n');
check('sample inventory expands to ' + total + ' labels', labels.length === total && total === 84, labels.length);
check('zero-count plants are skipped', !labels.some(p => p.slug === 'butterfly-milkweed'));
check('84 labels starting at #7 need 2 pages', pageCount(r.bytes) === 2, pageCount(r.bytes));
check('sample PDF is Letter', mediaBox(r.bytes) === '0 0 612 792');
check('sample PDF has no text overflow', r.overflows.length === 0, r.overflows.join(','));

// 3) geometry constants match make_avery5167.py
const T = L.TEMPLATE;
check('Avery 5167 geometry', T.labelW === 126 && T.labelH === 36 && T.left === 20.25 && T.top === 36 && T.hPitch === 148.5 && T.vPitch === 36 && T.perPage === 80);

console.log(failures ? failures + ' failure(s)' : 'All checks passed');
process.exit(failures ? 1 : 0);
