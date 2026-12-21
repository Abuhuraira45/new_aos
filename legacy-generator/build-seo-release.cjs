throw new Error('Retired generator. Use the static website and the read-only verification tools.');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const preview = path.join(__dirname, 'new_AOS');
const release = path.join(__dirname, 'seo-release-draft');
const routes = require('./seo-production-urls.json');
const {faqItems,faqModified,answerHTML,detailsHTML}=require('./faq-render.cjs');
const {optimizeReleaseImages}=require('./optimize-release-images.cjs');
const origin = 'https://architectsofthesea.com';
const newspaper = { '@id': origin + '/#organization', '@type': 'Organization', name: 'Architects of the Sea' };
const routeFor = file => new URL(routes[file]).pathname;
const redirects = [
  { source: '/about', destination: '/#team', permanent: true },
  { source: '/services', destination: '/#departments', permanent: true },
  { source: '/get-a-quote', destination: '/quote', permanent: true },
  { source: '/privacy', destination: '/privacy-policy', permanent: true },
  { source: '/posts', destination: '/blog', permanent: true },
  { source: '/categories', destination: '/blog', permanent: true },
  { source: '/category/:slug', destination: '/blog', permanent: true },
];
const rewrites = [];
const escape = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

fs.mkdirSync(release, { recursive: true });
for (const directory of ['assets', 'vendor']) {
  fs.cpSync(path.join(preview, directory), path.join(release, directory), { recursive: true });
}
for (const entry of fs.readdirSync(preview)) {
  if (/\.(css|js)$/.test(entry)) fs.copyFileSync(path.join(preview, entry), path.join(release, entry));
}

for (const [file, canonical] of Object.entries(routes)) {
  const original = fs.readFileSync(path.join(preview, file), 'utf8');
  assert.match(original, /<meta name="robots" content="noindex, nofollow">/);
  if (file === 'faq.html') faqItems.forEach(item=>assert.ok(original.includes(detailsHTML(item)), 'Regenerate FAQ HTML before building: '+item.id));
  let html = original.replace('<meta name="robots" content="noindex, nofollow">', '');
  html = html.replace(/((?:href|src)=")\.\/([^"#?]+)([^"]*)"/g, (_, prefix, target, suffix) => {
    const destination = Object.hasOwn(routes, target) ? routeFor(target) : '/' + target;
    return prefix + destination + suffix + '"';
  });
  let metadata = '<link rel="canonical" href="' + escape(canonical) + '"><meta property="og:url" content="' + escape(canonical) + '">';
  if (file === 'index.html') metadata += '<meta name="msvalidate.01" content="747A84AA88BB67A815A6BCEFC5CD0A1C">';
  if (file === 'faq.html') metadata += '<script type="application/ld+json">'+JSON.stringify({
    '@context':'https://schema.org','@type':'FAQPage','@id':canonical+'#webpage',url:canonical,
    name:'Naval architecture and marine engineering frequently asked questions',inLanguage:'en',
    dateModified:faqModified,
    publisher:newspaper,
    mainEntity:faqItems.map(item=>({'@type':'Question','@id':canonical+'#faq-'+item.id,name:item.question,
      acceptedAnswer:{'@type':'Answer',text:answerHTML(item,true)}})),
  }).replaceAll('<','\\u003c')+'</script>';
  html = html.replace(/(property="og:image" content=")\.\//g, '$1' + origin + '/');
  if (file.startsWith('blog-')) {
    const headline = original.match(/<h1>([^<]+)<\/h1>/)[1];
    const image = original.match(/<figure><img src="\.\/([^"]+)"/)[1];
    const datePublished = original.match(/<time datetime="(\d{4}-\d{2}-\d{2})"/)?.[1] ?? '2026-11-23';
    metadata += '<script type="application/ld+json">' + JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline,
      mainEntityOfPage: canonical,
      datePublished,
      image: origin + '/' + image,
      author: original.includes('<p class="article-meta">Abu Huraira Javaid · Originally published') ? { '@type': 'Person', name: 'Abu Huraira Javaid', sameAs: 'https://www.linkedin.com/in/abu-huraira-javaid/' } : newspaper,
      publisher: newspaper,
    }).replaceAll('<', '\\u003c') + '</script>';
  }
  html = html.replace('</head>', metadata + '</head>');
  // Fresh user-owned GTM container; GA4 is configured inside it, not directly here.
  const googleTag = '<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-PWZ24SPC"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag(\'js\',new Date());</script>';
  html = html.replace('<head>', '<head>' + googleTag + '<script src="/analytics-events.js" defer></script>');
  assert.equal([...html.matchAll(/rel="canonical"/g)].length, 1);
  assert.doesNotMatch(html, /name="robots" content="noindex/);
  fs.writeFileSync(path.join(release, file), html);
  const route = routeFor(file);
  redirects.push({ source: '/' + file, destination: route, permanent: true });
  if (route !== '/') rewrites.push({ source: route, destination: '/' + file });
}

const headers = [{
  source: '/(.*)',
  has: [{ type: 'host', value: '.*\\.vercel\\.app' }],
  headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
}];
headers.push({source:'/assets/optimized/:path*',headers:[{key:'Cache-Control',value:'public, max-age=31536000, immutable'}]});
fs.writeFileSync(path.join(release, 'vercel.json'), JSON.stringify({ trailingSlash: false, redirects, rewrites, headers }, null, 2) + '\n');
fs.writeFileSync(path.join(release, 'robots.txt'), 'User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml\n');
fs.writeFileSync(path.join(release, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + Object.entries(routes).map(([file,url]) => '  <url><loc>' + escape(url) + '</loc>' + (['index.html','faq.html'].includes(file)?'<lastmod>'+faqModified+'</lastmod>':'') + '</url>').join('\n') + '\n</urlset>\n');
console.log('Built production draft with ' + Object.keys(routes).length + ' canonical URLs. Preview source was read only.');
optimizeReleaseImages(release);
