// Export verified files to a fresh local directory. No deploy or in-place updates.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {verify,hash} = require('./verify-workspace.cjs');

function build(destination, {preview = false} = {}) {
  assert(destination, 'Pass a new output path outside the repository');
  const root = fs.realpathSync(path.join(__dirname, '..'));
  const output = path.join(fs.realpathSync(path.dirname(path.resolve(destination))), path.basename(path.resolve(destination)));
  const relative = path.relative(root, output);
  assert(relative === '..' || relative.startsWith('..'+path.sep) || path.isAbsolute(relative), 'Use a path outside the repository');
  const {manifest,overlay} = verify({production:!preview,preview});
  fs.mkdirSync(output);
  for (const {file,sha256} of manifest) {
    const target = path.join(output,file);
    fs.mkdirSync(path.dirname(target),{recursive:true});
    if (overlay.has(file)) fs.writeFileSync(target,overlay.get(file),{flag:'wx'});
    else fs.copyFileSync(path.join(root,file),target,fs.constants.COPYFILE_EXCL);
    assert.equal(hash(fs.readFileSync(target)),sha256,file);
  }
  console.log('Verified local export',output,manifest.length,'files');
}
if (require.main === module) build(process.argv[2]);
module.exports = {build};
