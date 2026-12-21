// Repo-first reconciliation. A mismatch requires a reviewed PR, never an automatic push.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const path=require('node:path');
const {verify,hash}=require('./verify-workspace.cjs');
const {check}=require('./check-live.cjs');
const repo=path.resolve(__dirname,'..');
const origin='https://github.com/Abuhuraira45/new_aos.git';
const git=(...args)=>execFileSync('git',args,{cwd:repo,env:{...process.env,GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'never'}});
const value=(...args)=>git(...args).toString().trim();
function matchTree(site,commit) {
  assert(/^[a-f0-9]{40}$/.test(commit),'Expected a full commit SHA');
  const tree=value('ls-tree','-r','--name-only',commit).split('\n').filter(name=>
    !/^(?:tools\/|legacy-generator\/|docs\/|README\.md$|\.vercelignore$|\.gitignore$)/.test(name));
  assert.deepEqual(tree.sort(),site.manifest.map(item=>item.file).sort(),'Unclassified files or missing public paths');
  for (const item of site.manifest) {
    assert.equal(hash(git('show',commit+':'+item.file)),item.sha256,'Uncommitted or different file '+item.file);
  }
}
async function sync(id,expected,mode,proof) {
  assert(['--dry-run','--sync'].includes(mode),'Use --dry-run or --sync');
  assert.equal(value('remote','get-url','origin'),origin);
  assert.equal(value('status','--porcelain'),'','Checkout must be clean');
  assert.equal(value('rev-parse','HEAD'),expected);
  matchTree(verify({production:mode==='--sync'}),expected);
  if (mode==='--dry-run') return {result:'local tree verified only',commit:expected};
  const main=()=>value('ls-remote','origin','refs/heads/main').split(/\s+/)[0];
  assert.equal(value('branch','--show-current'),'main');
  assert.equal(main(),expected,'Stop and reconcile through a PR');
  const site=await check(id,proof || process.env.AOS_VERCEL_EVIDENCE);
  matchTree(site,expected);
  assert.equal(main(),expected,'Remote main changed during checks');
  return {result:'already synced',deployment:id,commit:expected,files:site.manifest.length};
}
module.exports={sync,matchTree};
if(require.main===module) sync(...process.argv.slice(2)).then(console.log).catch(error=>{
  console.error(error.message);
  process.exitCode=1;
});
