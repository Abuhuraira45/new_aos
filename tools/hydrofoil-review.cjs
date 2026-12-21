const assert = require('node:assert/strict');
const file = 'hydrofoil-diving-boat.html';
const route = '/projects/hydrofoil-diving-boat';
const links = ['services.html','catamaran-design.html','work-boat-design.html'];
const facts = [
  ['Length overall','24 ft'],
  ['Material','plywood with a fibreglass composite exterior laminate'],
  ['Engines','2 x 300 HP'],
  ['Design speed target:','45 knots'],
  ['Builder','K Production'],
  ['Foil','dihedral foil spanning the tunnel between the hulls (catamaran)']
];

function checkPage(html,name) {
  assert(!/\[CLIENT\s+TO\s+CONFIRM/i.test(html.replace(/<[^>]+>/g,'')), 'Unresolved field in '+name);
  assert(!/\[CLIENT\s+TO\s+CONFIRM/i.test(html), 'Unresolved markup in '+name);
}

function checkDesign(html) {
  checkPage(html,file);
  assert(html.includes('<meta name="robots" content="noindex, follow">'));
  assert(html.includes('<h1>Hydrofoil diving boat design</h1>'));
  assert(!/\b(?:built|delivered|in service|measured|capacity|price|range)\b/i.test(html));
  const body = html.match(/<article class="article-body">([\s\S]*?)<\/article>/)?.[1];
  assert(body && body.includes('<figcaption>Illustrative rendering</figcaption>'));
  assert.equal((body.match(/<img\b/g)||[]).length,1);
  assert(body.includes('src="/assets/project-plywood-hydrofoil-catamaran-hero.webp"'));
  assert(!html.includes('photo-slot'));
  const spec = body.match(/<dl class="project-specs">([\s\S]*?)<\/dl>/)?.[1];
  assert(spec, 'Missing project specifications');
  assert.deepEqual([...spec.matchAll(/<div><dt>([^<]+)<\/dt><dd>([^<]+)<\/dd><\/div>/g)]
    .map(m=>[m[1],m[2]]),facts,'Hydrofoil design facts differ');
  assert.equal((body.match(/\bknots\b/gi)||[]).length,1);
}

// The source tree always uses the published portfolio card as the fallback.
// Add the draft, route and three links together only in the protected review export.
function reviewFiles(text,config,design) {
  const overlay = new Map([[file,Buffer.from(design)]]);
  config.rewrites.push({source:route,destination:'/'+file});
  overlay.set('vercel.json',Buffer.from(JSON.stringify(config,null,2)+'\n'));
  for (const page of links) {
    const changed = text(page).replace('href="/projects#plywood-hydrofoil-catamaran">hydrofoil diving boat',
      'href="'+route+'">hydrofoil diving boat');
    assert(changed.includes('href="'+route+'"'),'Missing review link '+page);
    overlay.set(page,Buffer.from(changed));
  }
  // Keep the existing preview portfolio link in both static and filtered cards.
  const id = 'plywood-hydrofoil-catamaran';
  const projects = text('projects.html').replace(
    /(<article[^>]*id="plywood-hydrofoil-catamaran"[^>]*>[\s\S]*?Illustrative rendering\.<\/p>)/,
    '$1<p class="project-detail-note"><a href="'+route+'">View the diving boat design</a></p>');
  const data = text('projects-data.js').replace('"id": "'+id+'",',
    '"id": "'+id+'",\n    "designPage": "'+route+'",');
  assert(projects.includes(route) && data.includes(route));
  overlay.set('projects.html',Buffer.from(projects));
  overlay.set('projects-data.js',Buffer.from(data));
  return overlay;
}
module.exports={file,route,links,facts,checkPage,checkDesign,reviewFiles};
