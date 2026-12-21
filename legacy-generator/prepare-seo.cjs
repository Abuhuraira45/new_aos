throw new Error('Retired generator. Use the static website and the read-only verification tools.');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, 'new_AOS');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const write = (name, content) => fs.writeFileSync(path.join(root, name), content);
const pages = {
  'index.html': ['Architects of the Sea | Naval Architecture & Marine Engineering', 'Naval architecture and marine engineering for yachts, commercial craft and floating structures, from concept design to construction drawings.', '/'],
  'projects.html': ['Vessel Design Projects | Architects of the Sea', 'Explore yacht, houseboat and charter catamaran concepts, with design specifications and intended performance.', '/projects'],
  'blog.html': ['Naval Architecture Design Notes | Architects of the Sea', 'Read practical design notes on preparing a vessel brief, understanding stability and defining hull performance.', '/blog'],
  'blog-vessel-design-brief.html': ['How to Write a Vessel Design Brief | Architects of the Sea', 'Prepare a vessel design brief covering intended use, operating conditions, builder inputs and design deliverables.', '/blog/vessel-design-brief'],
  'blog-stability-performance.html': ['Vessel Stability and Hull Performance | Architects of the Sea', 'Understand how vessel loading, hull form, propulsion and stability inform design decisions.', '/blog/stability-performance'],
  'faq.html': ['Naval Architecture FAQs | Architects of the Sea', 'Find answers about vessel types, design and engineering scope, shipyard coordination, fees and project timelines.', '/faq'],
  'careers.html': ['Naval Architecture Careers | Architects of the Sea', 'Explore sample naval architecture and marine structural engineering roles and express interest in future opportunities.', '/careers'],
  'contact.html': ['Contact Architects of the Sea | Naval Architecture', 'Discuss a vessel design or engineering enquiry with Architects of the Sea by form, email, WhatsApp or scheduled meeting.', '/contact'],
  'quote.html': ['Request a Vessel Design Quote | Architects of the Sea', 'Share your vessel type, design stage and engineering requirements to request a scoped quote from Architects of the Sea.', '/quote'],
};
const esc = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const org = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': 'https://architectsofthesea.com/#organization',
  name: 'Architects of the Sea',
  url: 'https://architectsofthesea.com/',
  email: 'abu_huraira@architectsofthesea.com',
  sameAs: ['https://www.linkedin.com/company/architects-of-the-sea'],
};
for (const [file, [title, description]] of Object.entries(pages)) {
  let html = read(file).replace(/<title>[^<]+<\/title>/, '<title>' + esc(title) + '</title>')
    .replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + esc(description) + '">');
  if (file !== 'index.html' && file !== 'contact.html') {
    html = html.replace('<link rel="preload" href="./assets/abu-huraira-portrait.png" as="image">', '');
  }
  if (!html.includes('property="og:title"')) {
    const tags = { 'og:title': title, 'og:description': description, 'og:site_name': 'Architects of the Sea', 'og:type': file.startsWith('blog-') ? 'article' : 'website' };
    const markup = Object.entries(tags).map(([key, value]) => '<meta property="' + key + '" content="' + esc(value) + '">').join('');
    html = html.replace('</head>', markup + (file === 'index.html' ? '<script type="application/ld+json">' + JSON.stringify(org) + '</script>' : '') + '</head>');
  }
  write(file, html);
}

// Generate the same cards used by the existing runtime for the initial HTML.
const catalog = { innerHTML: '' };
const context = vm.createContext({ window: {}, document: { getElementById: id => id === 'project-catalog' ? catalog : null }, location: { hash: '' }, addEventListener() {} });
vm.runInContext(read('projects-data.js'), context);
vm.runInContext(read('projects-page.js'), context);
if (!catalog.innerHTML.includes('<article')) throw new Error('Project catalogue generation failed');
const projects = read('projects.html').replace(/(<div class="catalog-grid" id="project-catalog">)[\s\S]*?(<\/article><\/div>|<\/div>)(?:<noscript>[\s\S]*?<\/noscript>)?(?=<\/section>)/, (_, open) => open + catalog.innerHTML + '</div>');
if (!projects.includes(catalog.innerHTML)) throw new Error('Project catalogue insertion failed');
write('projects.html', projects);

const productionUrls = Object.fromEntries(Object.entries(pages).map(([file, [, , route]]) => [file, 'https://architectsofthesea.com' + route]));
fs.writeFileSync(path.join(__dirname, 'seo-production-urls.json'), JSON.stringify(productionUrls, null, 2) + '\n');
