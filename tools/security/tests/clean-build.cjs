// Exercise the normal build from a source-only checkout, outside the inspiration tree.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../../..');
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'cert-x-clean-build-'));
const outputs = Object.values(require('../../picker/outputs.cjs'));
const hashes = base => Object.fromEntries(outputs.map(file => [file, crypto.createHash('sha256').update(fs.readFileSync(path.join(base, file))).digest('hex')]));
try {
  const files = execFileSync('git', ['ls-files', '--cached', '-z'], { cwd: root, encoding: 'utf8', windowsHide: true }).split('\0')
    .filter(Boolean);
  for (const file of new Set(files)) {
    const source = path.resolve(root, file), target = path.resolve(directory, file);
    assert.ok(source.startsWith(root + path.sep) && target.startsWith(directory + path.sep));
    if (outputs.includes(file)) continue;
    // The package must be reproducible from the files registered in Git.
    if (!fs.existsSync(source)) continue;
    assert.ok(fs.lstatSync(source).isFile(), 'Only regular source files belong in this test: ' + file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(source, target);
  }
  assert.equal(fs.existsSync(path.join(directory, 'node_modules')), false);
  assert.equal(fs.existsSync(path.join(directory, 'providers/ptk-connection.json')), false);
  assert.equal(fs.existsSync(path.join(directory, 'tools/picker/original')), false);
  assert.equal(fs.existsSync(path.join(directory, 'tools/picker/compile-legacy.cjs')), false);
  const expected = hashes(root);
  for (const file of outputs) assert(!fs.existsSync(path.join(directory, file)), file);
  const build = () => execFileSync(process.execPath, ['tools/picker/apply-picker.js'], { cwd: directory, encoding: 'utf8', windowsHide: true });
  build();
  const first = hashes(directory);
  assert.deepEqual(first, expected, 'Standalone source build must match the reviewed checkout');
  // Also prove a stale product cannot survive an incremental rebuild.
  for (const file of outputs) fs.appendFileSync(path.join(directory, file), '\n/* stale output */\n');
  build();
  assert.deepEqual(hashes(directory), first, 'A second build must be byte-identical');
  console.log(JSON.stringify({ sourceFiles: new Set(files).size, standalone: true, deterministic: true, hashes: first }));
} finally {
  const resolved = fs.realpathSync(directory);
  assert.ok(resolved.startsWith(fs.realpathSync(os.tmpdir()) + path.sep) && path.basename(resolved).startsWith('cert-x-clean-build-'));
  fs.rmSync(resolved, { recursive: true, force: true });
}
