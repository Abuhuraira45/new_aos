throw new Error('Retired generator. Use the static website and the read-only verification tools.');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const sha=bytes=>crypto.createHash('sha1').update(bytes).digest('hex');
function optimizeReleaseImages(release){
  const file=path.join(__dirname,'image-optimization.json');
  if(!fs.existsSync(file))return;
  const images=JSON.parse(fs.readFileSync(file,'utf8')).images.filter(x=>x.selected);
  const bySource=new Map(images.map(x=>[x.source,x]));
  for(const image of images){
    if(sha(fs.readFileSync(path.join(release,'assets',image.source)))!==image.sourceSha1)throw Error('Regenerate lossless images for changed source: '+image.source);
    const source=path.join(__dirname,'lossless-candidates',path.basename(image.destination));
    const dest=path.join(release,image.destination);
    fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(source,dest);
  }
  function optimizedUrl(url){
    const match=url.match(/^(\.\/|\/|)assets\/([^?#]+)(.*)$/);
    if(!match||!bySource.has(match[2]))return url;
    return match[1]+bySource.get(match[2]).destination+match[3];
  }
  const references=[];
  for(const filename of fs.readdirSync(release)){
    const absolute=path.join(release,filename);
    if(!/\.(html|css|js)$/.test(filename))continue;
    const original=fs.readFileSync(absolute,'utf8');let result=original;
    if(filename.endsWith('.html')){
      // Change only visible image sources and existing matching preloads.
      // Metadata, structured data, icons, DOM nodes and other attributes stay intact.
      result=result.replace(/<(?:img|link)\b[^>]*>/gi,tag=>{
        const img=/^<img\b/i.test(tag);
        if(!img&&(!/rel="preload"/.test(tag)||!/as="image"/.test(tag)))return tag;
        return tag.replace(/\b(src|href)="([^"]+)"/g,(full,key,url)=>{
          if((img&&key!=='src')||(!img&&key!=='href'))return full;
          const next=optimizedUrl(url);if(next!==url)references.push({file:filename,from:url,to:next});
          return key+'="'+next+'"';
        });
      });
    }else if(filename.endsWith('.css')){
      result=result.replace(/url\((['"]?)([^'"\)]+)\1\)/g,(full,quote,url)=>{
        const next=optimizedUrl(url);if(next===url)return full;
        references.push({file:filename,from:url,to:next});return 'url('+quote+next+quote+')';
      });
    }else if(filename==='projects-data.js'){
      result=result.replace(/("image"\s*:\s*")([^"]+)(")/g,(full,prefix,url,suffix)=>{
        const next=optimizedUrl(url);if(next!==url)references.push({file:filename,from:url,to:next});return prefix+next+suffix;
      });
    }
    if(result!==original)fs.writeFileSync(absolute,result);
  }
  fs.writeFileSync(path.join(__dirname,'outputs/image-delivery-changes.json'),JSON.stringify({images,references},null,2)+'\n');
}
module.exports={optimizeReleaseImages};
