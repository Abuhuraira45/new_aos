throw new Error('Retired generator. Use the static website and the read-only verification tools.');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, 'new_AOS');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const write = (file, html) => fs.writeFileSync(path.join(root, file), html);
const images = require('./migration-images.json');
const routesPath = path.join(__dirname, 'seo-production-urls.json');
const routes = JSON.parse(fs.readFileSync(routesPath, 'utf8'));
const origin = 'https://architectsofthesea.com';
const template = read('blog-vessel-design-brief.html');
const articleActions = template.match(/<div class="page-actions">[\s\S]*?<\/div>/)?.[0] ?? '';
const added = Object.fromEntries(images.map(({slug}) => ['/blog/' + slug, 'blog-' + slug + '.html']));
added['/privacy-policy'] = 'privacy-policy.html';
const links = { ...added, '/blog':'blog.html', '/contact':'contact.html', '/quote':'quote.html', '/faq':'faq.html', '/services':'index.html#departments', '/about':'index.html#team', '/':'index.html' };
const esc = value => value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
function extract(html, start, tag) {
  const re = new RegExp('<\\/?' + tag + '(?=[\\s>])[^>]*>', 'gi');
  re.lastIndex = start;
  const open = re.exec(html);
  if (!open || open.index !== start) throw Error('Missing content wrapper');
  let depth = 1;
  for (let m; (m = re.exec(html));) {
    depth += m[0].startsWith('</') ? -1 : 1;
    if (depth === 0) return html.slice(start + open[0].length, m.index);
  }
  throw Error('Unclosed content wrapper');
}
const cards = [];
for (const [route, file] of Object.entries(added)) {
  const legacy = fs.readFileSync(path.join(__dirname, 'migration-source', file), 'utf8');
  const privacy = route === '/privacy-policy';
  const image = images.find(item => route === '/blog/' + item.slug);
  const title = legacy.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)[1].replace(/<[^>]+>/g,'');
  const description = legacy.match(/<meta name="description" content="([^"]*)"/)[1];
  const sourceTitle = legacy.match(/<title>([^<]+)<\/title>/)[1];
  const wrapper = legacy.match(privacy || route.includes('iso-12215') ? /<article\s[^>]*>/ : /<div class="prose max-w-none">/);
  let body = extract(legacy, wrapper.index, wrapper[0].startsWith('<article') ? 'article' : 'div');
  body = body.replace(/<(script|style|iframe|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<img\b[^>]*>/gi, tag => tag.includes('houseboat-design-naval-architecture-DWAHIYRZ.png') ? tag.replace('/assets/houseboat-design-naval-architecture-DWAHIYRZ.png','./assets/legacy-houseboat-infographic.png') : '')
    .replace(/\sclass="[^"]*"/g, '')
    .replace(/href="(\/[^"]*)"/g, (full, href) => {
      const [pathname, hash] = href.split('#');
      if (!links[pathname]) return 'href="' + origin + href + '"';
      return 'href="./' + links[pathname] + (hash && !links[pathname].includes('#') ? '#' + hash : '') + '"';
    });
  body = body.replace('<button>Ask AOS / Get a Quote</button>', '<a class="button primary" href="./quote.html">Get a quote</a>')
    .replace('<a href="./contact.html"><button>Contact Us</button></a>', '<a class="button secondary" href="./contact.html">Contact us</a>');
  const imageUrl = image ? './assets/' + image.file : '';
  const picture = image ? '<figure><img src="' + imageUrl + '" alt="' + esc(image.alt) + '" width="' + image.width + '" height="' + image.height + '"><figcaption>AI-generated illustration.</figcaption></figure>' : '';
  const date = legacy.match(/"datePublished":"(\d{4}-\d{2}-\d{2})"/)?.[1];
  const author = /"author":\{"@type":"Person","name":"Abu Huraira Javaid"/.test(legacy) ? 'Abu Huraira Javaid' : 'Architects of the Sea';
  const byline = privacy ? '<p class="article-meta">Effective date: 14 June 2026 · Version 1.1</p>' : '<p class="article-meta">' + author + ' · Originally published <time datetime="' + date + '">' + new Intl.DateTimeFormat('en-GB',{dateStyle:'long',timeZone:'UTC'}).format(new Date(date)) + '</time></p>';
  const main = '<main id="main" class="article-page"><section class="page-intro" id="page-top"><p class="small-label">Architects of the Sea</p><h1>' + title + '</h1><p>' + description + '</p>' + (privacy ? '' : articleActions) + '</section><article class="article-body migration-article">' + byline + picture + body + '<div class="article-end"><a href="./' + (privacy ? 'contact.html">Contact our team' : 'blog.html">All design notes') + '</a></div></article></main>';
  let html = template.replace(/<main\b[\s\S]*?<\/main>/, () => main)
    .replace(/<title>[^<]+<\/title>/, () => '<title>' + sourceTitle + '</title>')
    .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]+"/g, (_, prefix) => prefix + description + '"')
    .replace(/(<meta property="og:title" content=")[^"]+"/, (_, prefix) => prefix + sourceTitle + '"')
    .replace(/(<meta property="og:type" content=")[^"]+"/, (_, prefix) => prefix + (privacy ? 'website' : 'article') + '"');
  if (image) {
    html = html.replace('</head>', '<meta property="og:image" content="' + imageUrl + '"><meta property="og:image:alt" content="' + esc(image.alt) + '"></head>');
    cards.push('<article class="blog-card"><a href="./' + file + '"><img src="' + imageUrl + '" alt="' + esc(image.alt) + '" width="' + image.width + '" height="' + image.height + '" loading="lazy"><div><p class="small-label">Design notes</p><h2>' + title + '</h2><p>' + description + '</p><span class="read-article">Read article</span></div></a></article>');
  }
  write(file, html);
  routes[file] = origin + route;
}
const marker = '<!-- Migrated article cards -->';
const blog = read('blog.html');
if (blog.includes(marker)) write('blog.html', blog.replace(/<!-- Migrated article cards -->[\s\S]*?<!-- End migrated article cards -->/, () => marker + cards.join('') + '<!-- End migrated article cards -->'));
else write('blog.html', blog.replace('</div></section></main>', marker + cards.join('') + '<!-- End migrated article cards --></div></section></main>'));
for (const file of Object.keys(routes)) {
  const html = read(file);
  if (!html.includes('class="footer-privacy"')) {
    write(file, html.replace('<div class="footer-bottom">', '<div class="footer-bottom"><a class="footer-privacy" href="./privacy-policy.html">Privacy policy</a>'));
  }
}
fs.writeFileSync(routesPath, JSON.stringify(routes,null,2)+'\n');
