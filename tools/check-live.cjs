// Compare Vercel evidence and the public responses to the reviewed repository.
// This module has no deployment, Git or filesystem write operation.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {verify,origin,hash} = require('./verify-workspace.cjs');
const project = 'prj_rP9WcsYrmALYqFeH7UmZtWfU08zq';

function compareFiles(site, evidence, id, preview = false) {
  assert(/^dpl_[A-Za-z0-9]+$/.test(id), 'Provide the deployment ID');
  assert.equal(evidence.id, id);
  assert.equal(evidence.projectId, project);
  assert.equal(evidence.state, 'READY');
  if (preview) {
    assert.equal(evidence.target,null);
    assert.equal(evidence.protected,true);
  } else {
    assert.equal(evidence.target,'production');
    assert.equal(evidence.resolvedHost,new URL(origin).hostname);
  }
  const files = new Map(evidence.files.map(item=>[item.path,item.uid]));
  assert.equal(files.size,evidence.files.length,'Duplicate deployment path');
  assert.equal(files.size,site.manifest.length,'Deployment file count differs');
  for (const item of site.manifest)
    assert.equal(files.get('src/'+item.file),item.sha,'Deployment mismatch '+item.file);
}

async function request(url) {
  for (let i=0;i<3;i++) {
    try {
      const r=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(25000)});
      if (r.status>=500 || r.status===429) throw Error(url+' HTTP '+r.status);
      return r;
    } catch (err) {
      if (i===2) throw err;
      await new Promise(resolve=>setTimeout(resolve,1000*(i+1)));
    }
  }
}

async function check(id,proofPath,{preview=false, get=request}={}) {
  const site=verify({production:!preview,preview});
  assert(proofPath,'Supply the freshly checked Vercel evidence JSON path');
  const proof=JSON.parse(fs.readFileSync(proofPath,'utf8'));
  compareFiles(site,proof,id,preview);
  if (preview) return site; // Source comparison only. Never send auth to a supplied URL.
  const byFile=new Map([...site.routes].map(([route,file])=>[file,route]));
  const targets=site.manifest.filter(item=>item.file!=='vercel.json');
  for (let i=0;i<targets.length;i+=5) {
    await Promise.all(targets.slice(i,i+5).map(async item=>{
      const route=byFile.get(item.file);
      const url=origin+(route || '/'+item.file);
      const response=await get(url);
      assert.equal(response.status,200,url);
      assert.equal(hash(Buffer.from(await response.arrayBuffer())),item.sha256,url);
      if (route) {
        assert(!/noindex|none/i.test(response.headers.get('x-robots-tag')||''),url);
        for (const key of ['x-content-type-options','x-frame-options','referrer-policy','permissions-policy'])
          assert(response.headers.has(key),'Missing '+key+' at '+url);
      }
    }));
  }
  const www=await get('https://www.architectsofthesea.com/blog');
  assert.equal(www.status,308);
  assert.equal(www.headers.get('location'),origin+'/blog');
  const alt=await get('https://new-aos.vercel.app/blog');
  assert.equal(alt.status,200);
  assert(/noindex/i.test(alt.headers.get('x-robots-tag')||''));
  return site;
}
module.exports={check,compareFiles};
if (require.main===module) {
  const [id,file,mode]=process.argv.slice(2);
  const preview=mode==='--preview-manifest';
  check(id,file,{preview}).then(site=>console.log(preview?'Preview source matches':'Production matches',site.manifest.length))
    .catch(err=>{console.error(err.message);process.exitCode=1;});
}
