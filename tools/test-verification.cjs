const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {verify} = require('./verify-workspace.cjs');
const {compareFiles} = require('./check-live.cjs');

const site = verify();
const id = 'dpl_Test';
const preview = {
  id, state: 'READY', projectId: 'prj_rP9WcsYrmALYqFeH7UmZtWfU08zq',
  target: null, protected: true,
  files: site.manifest.map(({file,sha})=>({path:'src/'+file,uid:sha}))
};
compareFiles(site,preview,id,true);
for (const patch of [
  {id:'dpl_Other'}, {state:'BUILDING'}, {projectId:'wrong'}, {target:'production'},
  {protected:false}, {files:preview.files.slice(1)},
  {files:preview.files.map(f=>f.path==='src/vercel.json'?{...f,uid:'wrong'}:f)}
]) assert.throws(()=>compareFiles(site,{...preview,...patch},id,true));
assert.throws(()=>compareFiles(site,preview,id,false));
const production = verify({production:true});
assert(!production.manifest.some(item=>item.file.startsWith('drafts/')));
assert.equal(production.routes.size, production.indexed.length);
const leaked = {...preview, files:[...preview.files, {path:'src/drafts/example.html',uid:'extra'}]};
assert.throws(()=>compareFiles(production,leaked,id,true), /file count/);
const archive = path.join(__dirname,'../legacy-generator');
for (const file of fs.readdirSync(archive).filter(f=>f.endsWith('.cjs'))) {
  const source = fs.readFileSync(path.join(archive,file),'utf8');
  assert(source.startsWith("throw new Error('Retired generator."),file);
}
console.log('PASS: manifest, target, draft and archive safeguards');
