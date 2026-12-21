throw new Error('Retired generator. Use the static website and the read-only verification tools.');
const fs=require('node:fs');
const path=require('node:path');
const {faqItems,escape,detailsHTML}=require('./faq-render.cjs');
const root=path.join(__dirname,'new_AOS');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const write=(file,html)=>fs.writeFileSync(path.join(root,file),html);
let faq=read('faq.html');
const section=faq.match(/<section class="faq-section[^>]*>[\s\S]*?<\/section>/)?.[0];
if(!section)throw Error('FAQ section missing');
const grid=section.indexOf('<div class="faq-grid reveal">');
if(grid<0)throw Error('FAQ accordion layout missing');
const updated=section.slice(0,grid)+'<div class="faq-grid reveal">'+faqItems.map(detailsHTML).join('')+'</div></section>';
faq=faq.replace(section,()=>updated);
const title='Naval Architecture & Marine Engineering FAQs | Architects of the Sea';
const description='Answers about yacht and boat design, hull optimization, stability, CFD, structural FEA, engineering fees and construction coordination from Architects of the Sea.';
faq=faq.replace(/<title>[^<]*<\/title>/,()=>'<title>'+escape(title)+'</title>')
  .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*"/g,(_,prefix)=>prefix+escape(description)+'"')
  .replace(/(<meta property="og:title" content=")[^"]*"/,(_,prefix)=>prefix+escape(title)+'"')
  .replace('Practical answers about vessel briefs, our five departments and working with your shipyard.','Practical answers about vessel design, hull performance, stability, structures, systems and working with your shipyard.');
write('faq.html',faq);
let home=read('index.html');
const previews=[
  {id:'project-brief',summary:'Share the vessel’s intended use, size, operating area, passenger or payload needs, available drawings and required design stage. These define the scope of your quotation.'},
  {id:'shipyard-coordination',summary:'Yes. Our Construction Drawings & Coordination Team can work with your builder on agreed drawings, technical interfaces and revisions.'},
];
const html='<div class="home-faq-preview">'+previews.map(({id,summary})=>{const item=faqItems.find(x=>x.id===id);return '<article><h3><a href="./faq.html#faq-'+id+'">'+escape(item.question)+'</a></h3><p>'+escape(summary)+'</p></article>';}).join('')+'</div>';
if(!home.includes('<div class="home-faq-preview">'))throw Error('Home FAQ preview missing');
home=home.replace(/<div class="home-faq-preview">[\s\S]*?<\/div>/,()=>html);
write('index.html',home);
console.log('Updated '+faqItems.length+' native FAQ accordions and the existing two home preview cards.');
