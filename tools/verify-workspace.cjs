// Node 24. Validate the checked-out static site without generating or modifying files.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const origin = 'https://architectsofthesea.com';
const hash = (bytes, algo = 'sha256') => crypto.createHash(algo).update(bytes).digest('hex');
const review = require('./hydrofoil-review.cjs');
const source = file => fs.readFileSync(path.join(root, file),'utf8');
const standalone = ['index.html','robots.txt','sitemap.xml','vercel.json','analytics-events.js',
  'consent.js','app.js','booking.js','contact-config.js','projects-data.js','projects-page.js',
  'request-forms.js','styles.css','tab-attention.js'];

function verify({production = false, preview = false} = {}) {
  assert(!(production && preview),'Cannot export a review as production');
  const config = JSON.parse(source('vercel.json'));
  assert(!JSON.stringify(config).includes('hydrofoil-diving-boat'), 'Review route in public configuration');
  let overlay = new Map();
  if (!production) {
    for (const name of fs.readdirSync(path.join(root,'drafts'),{recursive:true})) {
      if (name.endsWith('.html')) review.checkPage(source('drafts/'+name),name);
    }
    assert(fs.lstatSync(path.join(root,'drafts',review.file)).isFile());
    const design = source('drafts/'+review.file);
    review.checkDesign(design);
    if (preview) overlay = review.reviewFiles(source,config,design);
  }
  const read = file => overlay.get(file) ?? fs.readFileSync(path.join(root,file));
  const text = file => read(file).toString('utf8');
  assert(/^drafts\/$/m.test(text('.vercelignore')), 'Missing draft exclusion');
  assert(!/\/drafts(?:\/|")/i.test(JSON.stringify(config)), 'Draft routing is forbidden');
  const routes = new Map([['/', 'index.html']]);
  for (const {source, destination} of config.rewrites) {
    assert(/^\/[a-z0-9/-]+$/.test(source) && /^\/[a-z0-9-]+\.html$/.test(destination), source);
    assert(!routes.has(source) && !config.redirects.some(r => r.source === source), source);
    routes.set(source, destination.slice(1));
  }
  for (const required of ['/services','/work-boat-design','/catamaran-design','/blog','/projects','/quote'])
    assert(routes.has(required), required);
  const files = new Set([...standalone, ...routes.values()]);
  for (const folder of ['assets','vendor']) {
    assert(fs.lstatSync(path.join(root, folder)).isDirectory());
    for (const entry of fs.readdirSync(path.join(root, folder), {recursive:true})) {
      const name = folder + '/' + entry.replaceAll('\\','/');
      const stat = fs.lstatSync(path.join(root,name));
      assert(!stat.isSymbolicLink(),name);
      if (stat.isDirectory()) continue;
      assert(/^(assets\/(optimized\/)?[\w-]+\.(webp|jpg|jpeg|png|avif|svg)|vendor\/[\w.-]+\.(js|css|txt|woff2))$/i.test(name), name);
      files.add(name);
    }
  }
  assert.deepEqual(fs.readdirSync(root).filter(f=>f.endsWith('.html')).sort(), [...routes.values()].filter(f=>f!==review.file).sort());
  const manifest = [...files].sort().map(file => {
    if (!overlay.has(file)) assert(fs.lstatSync(path.join(root,file)).isFile(), file);
    const bytes = read(file);
    if (!file.startsWith('assets/')) {
      const body = bytes.toString();
      if (!preview) assert(!body.includes('hydrofoil-diving-boat'), 'Draft reference in '+file);
      assert(!/BEGIN [A-Z ]*PRIVATE KEY|sb_secret_|gh[pousr]_[\w-]{20}|github_pat_|sk-[A-Za-z0-9_-]{24}|[a-z]:[\\/]Codex[\\/]|service_role|Bearer [\w.-]{18}/i.test(body),file);
      if (file === 'contact-config.js') assert(/"apikey":\s*"sb_publishable_[\w-]+"/.test(body));
    }
    return {file,size:bytes.length,sha256:hash(bytes),sha:hash(bytes,'sha1')};
  });
  const consent = text('consent.js');
  assert(consent.includes('GTM-PWZ24SPC') && consent.includes('data-cookie-settings'));
  assert(text('analytics-events.js').includes('!window.aosAnalyticsAllowed'));
  require('./test-consent.cjs')(consent);
  const robots = text('robots.txt');
  assert(robots.includes('Allow: /') && robots.includes(origin+'/sitemap.xml') && !/^Disallow:\s*\/\s*$/mi.test(robots));
  const indexed = [], images = new Set();
  for (const [route,file] of routes) {
    const html = text(file), url = origin+route;
    review.checkPage(html,file);
    if (route === review.route) {
      assert(preview);
      review.checkDesign(html);
    } else {
      assert(!/<meta\b[^>]*\bnoindex\b/i.test(html),'Move unpublished pages to drafts/ '+route);
      indexed.push(url);
    }
    assert.equal((html.match(/<h1\b/gi)||[]).length,1,route);
    assert.equal((html.match(/rel="canonical"/g)||[]).length,1,route);
    assert(html.includes('rel="canonical" href="'+url+'"'),route);
    assert(/<title>[^<]{1,60}<\/title>/.test(html) && /<meta name="description" content="[^"]+"/.test(html),route);
    assert(html.includes('src="/consent.js" defer') && html.includes('data-cookie-settings'),route);
    assert(!/GTM-|googletagmanager\.com|google-analytics\.com/i.test(html),route);
    const img = html.match(/property="og:image" content="([^"]+)"/)?.[1];
    assert(img?.startsWith(origin+'/assets/') && files.has(img.slice(origin.length+1)) && !images.has(img),route);
    images.add(img);
    assert(html.includes('name="twitter:image" content="'+img+'"'),route);
    for (const [,ref] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const link = new URL(ref,url);
      if (link.origin !== origin) continue;
      assert(routes.has(link.pathname) || files.has(link.pathname.slice(1)),route+' '+ref);
      if (link.hash && routes.has(link.pathname))
        assert(text(routes.get(link.pathname)).includes('id="'+decodeURIComponent(link.hash.slice(1))+'"'),ref);
    }
    const schemas = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
    const types = schemas.map(s=>s['@type']);
    assert(!/"(?:FAQPage|HowTo)"/.test(JSON.stringify(schemas)),route);
    if (route === '/') assert(types.includes('Organization') && types.includes('WebSite') && html.includes('msvalidate.01'));
    else assert(types.includes('BreadcrumbList') && html.includes('aria-label="Breadcrumb"'),route);
    if (route.startsWith('/blog/')) {
      assert(schemas.some(s=>s['@type']==='Article' && s.mainEntityOfPage===url && s.author?.name && s.image && s.datePublished),route);
      assert(text('blog.html').includes('href="'+route+'"'),route);
    }
  }
  assert.deepEqual([...text('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]).sort(), indexed.sort());
  const homeLinks = [...text('index.html').matchAll(/href="\/projects#([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(homeLinks).size,6);
  const projects = text('projects.html');
  const data = JSON.parse(text('projects-data.js').split('window.AOS_PROJECTS = ')[1].trim().replace(/;$/,''));
  assert.deepEqual([...projects.matchAll(/<article class="catalog-card" id="([^"]+)"/g)].map(m=>m[1]),data.map(p=>p.id));
  const normalize = s=>s.replace(/<[^>]+>/g,' ').replaceAll('&amp;','&').replaceAll('&#39;',"'").replaceAll('&quot;','"').replace(/\s+/g,' ').trim();
  for (const p of data) {
    const card=normalize(projects.split('id="'+p.id+'"')[1].split('</article>')[0]);
    for (const field of [p.title,p.description,...p.specs.flat()]) assert(card.includes(normalize(field)),p.id);
  }
  return {manifest, routes, indexed, overlay};
}
module.exports = {verify, origin, hash};
if (require.main === module) {
  const r = verify({production:process.argv.includes('--production')});
  console.log({files:r.manifest.length, pages:r.routes.size, indexed:r.indexed.length});
}
