throw new Error('Retired generator. Use the static website and the read-only verification tools.');
const faqItems=require('./faq-content.json');
const routes=require('./seo-production-urls.json');
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function publicHref(href){
  if(!href.startsWith('./'))return href;
  const [file,hash]=href.slice(2).split('#');
  if(!routes[file])throw Error('Unknown FAQ internal link: '+href);
  return routes[file]+(hash?'#'+hash:'');
}
function answerHTML(item,absolute=false){
  const links=(item.links||[]).map(([href,label])=>'<a href="'+escape(absolute?publicHref(href):href)+'">'+escape(label)+'</a>').join(' · ');
  return '<p>'+escape(item.answer)+(links?' Related: '+links+'.':'')+'</p>';
}
function detailsHTML(item){
  return '<details class="faq" id="faq-'+escape(item.id)+'"><summary>'+escape(item.question)+'<span aria-hidden="true">+</span></summary><div>'+answerHTML(item)+'</div></details>';
}
module.exports={faqItems,faqModified:'2026-11-26',escape,answerHTML,detailsHTML};
