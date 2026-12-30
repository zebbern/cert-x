// Start with the tracked source only. Reinstall from the npm cache without the network.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../../..');
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'cert-x-clean-build-'));
const outputs = Object.values(require('../../picker/outputs.cjs'));
const inventory = require('../../picker/build-inventory.cjs');
const hashes = base => Object.fromEntries(outputs.map(file => [file, crypto.createHash('sha256').update(fs.readFileSync(path.join(base, file))).digest('hex')]));
try {
  const files = execFileSync('git', ['ls-files', '--cached', '-z'], { cwd: root, encoding: 'utf8', windowsHide: true }).split('\0')
    .filter(Boolean);
  for (const file of new Set(files)) {
    const source = path.resolve(root, file), target = path.resolve(directory, file);
    assert.ok(source.startsWith(root + path.sep) && target.startsWith(directory + path.sep));
    assert.ok(!outputs.includes(file), 'A compiler output is tracked: ' + file);
    assert.ok(fs.lstatSync(source).isFile(), 'Only regular source files belong in this test: ' + file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(source, target);
  }
  assert.equal(fs.existsSync(path.join(directory, 'node_modules')), false);
  assert.equal(fs.existsSync(path.join(directory, 'providers/ptk-connection.json')), false);
  assert.equal(fs.existsSync(path.join(directory, 'tools/picker/original')), false);
  assert.equal(fs.existsSync(path.join(directory, 'tools/picker/compile-legacy.cjs')), false);
  const npm = process.env.npm_execpath || (process.platform === 'win32'
    ? path.join(path.dirname(process.execPath),'node_modules/npm/bin/npm-cli.js') : null);
  execFileSync(npm ? process.execPath : 'npm', [
    ...(npm ? [npm] : []), 'ci', '--offline', '--ignore-scripts', '--no-audit', '--no-fund',
  ], {cwd:directory,windowsHide:true,stdio:'inherit'});
  const expected = hashes(root);
  const expectedFiles = inventory(root).files;
  for (const {name} of expectedFiles) {
    assert(!fs.existsSync(path.join(directory,name)), 'Installed files must not be tracked: '+name);
  }
  const dist = path.join(directory,'dist');
  const build = () => execFileSync(process.execPath, ['tools/picker/distribution.cjs'], { cwd: directory, encoding: 'utf8', windowsHide: true });
  build();
  const first = hashes(directory);
  assert.deepEqual(inventory(dist).files,expectedFiles,'Every packaged file must match the checkout');
  assert.deepEqual(hashes(dist),first);
  assert.deepEqual(first, expected, 'Standalone source build must match the reviewed checkout');
  // An upgrade must refresh both source and vendor copies without touching
  // local configuration or shipping unrelated files from the previous install.
  const local = path.join(directory,'providers/ptk-connection.json');
  fs.writeFileSync(local,'local fixture');
  fs.writeFileSync(path.join(directory,'pages/sidepanel.html'),'stale');
  fs.writeFileSync(path.join(directory,'pages/obsolete.js'),'unrelated');
  fs.unlinkSync(path.join(directory,'background/libraries/openai.mjs'));
  for (const file of outputs) fs.appendFileSync(path.join(directory, file), '\n/* stale output */\n');
  build();
  assert.deepEqual(hashes(directory), first, 'A second build must be byte-identical');
  assert.deepEqual(inventory(dist).files,expectedFiles);
  assert.deepEqual(hashes(dist),first);
  assert.equal(fs.readFileSync(local,'utf8'),'local fixture');
  assert(!fs.existsSync(path.join(dist,'providers/ptk-connection.json')));
  assert(!fs.existsSync(path.join(dist,'pages/obsolete.js')));
  console.log(JSON.stringify({ installedFiles:expectedFiles.length+1, sourceFiles: new Set(files).size, standalone: true, deterministic: true, hashes: first }));
} finally {
  const resolved = fs.realpathSync(directory);
  assert.ok(resolved.startsWith(fs.realpathSync(os.tmpdir()) + path.sep) && path.basename(resolved).startsWith('cert-x-clean-build-'));
  fs.rmSync(resolved, { recursive: true, force: true });
}
