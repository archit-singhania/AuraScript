'use strict';
const fs = require('node:fs');
const path = require('node:path');
const asar = require('@electron/asar');
const root = path.resolve(__dirname, '..');
const archive = path.resolve(process.env.AURA_PACKAGE_ASAR || path.join(root, 'dist/win-unpacked/resources/app.asar'));
const files = asar.listPackage(archive);
const packaged = new Set(files.map(entry => entry.replace(/^[\\/]+/, '').replace(/\\/g, '/')));
const expected = new Set();
const missing = [], mismatched = [], unexpected = [];
let checked = 0;
for (const directory of ['src', 'assets']) {
  for (const file of fs.readdirSync(path.join(root, directory), { recursive: true })) {
    const local = path.join(root, directory, file);
    if (!fs.statSync(local).isFile()) continue;
    const relative = directory + '/' + file.replace(/\\/g, '/');
    expected.add(relative);
    if (!packaged.has(relative)) {
      missing.push(relative);
      continue;
    }
    checked++;
    const archivePath = relative.split('/').join(path.sep);
    const data = asar.statFile(archive, archivePath).unpacked
      ? fs.readFileSync(path.join(archive + '.unpacked', relative))
      : asar.extractFile(archive, archivePath);
    if (!fs.readFileSync(local).equals(data)) mismatched.push(relative);
  }
}
for (const relative of packaged) {
  if (!/^(src|assets)\//.test(relative) || expected.has(relative)) continue;
  if (!asar.statFile(archive, relative.split('/').join(path.sep)).files) unexpected.push(relative);
}
const privateEntries = files.filter(entry => /(?:^|[\\/])(?:\.env(?:[.\\/]|$)|\.runtime|test-results|state\.json)(?:[\\/]|$)/.test(entry));
const result = {checkedAt: new Date().toISOString(), checked, missing, mismatched, unexpected, privateEntries};
const receipt = path.resolve(process.env.AURA_PACKAGE_RECEIPT || path.join(root, 'test-results/package-source-match.json'));
fs.mkdirSync(path.dirname(receipt), {recursive: true});
fs.writeFileSync(receipt, JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result, null, 2));
if (missing.length || mismatched.length || unexpected.length || privateEntries.length) process.exitCode = 1;
