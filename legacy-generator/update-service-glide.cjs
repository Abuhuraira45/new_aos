throw new Error('Retired generator. Use the static website and the read-only verification tools.');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'new_AOS')+path.sep;
if(path.relative(fs.realpathSync(__dirname),fs.realpathSync(root))!=='new_AOS'||fs.lstatSync(root).isSymbolicLink())throw Error('Unexpected destination');
let app=fs.readFileSync(root+'app.js','utf8');
const begin=app.indexOf("    const serviceTabs = all('[data-service-tab]');");
const end=app.indexOf("    const approach = document.getElementById('approach');",begin);
if(begin<0||end<0)throw Error('Service boundaries missing');
const replacement=String.raw`    const serviceTabs = all('[data-service-tab]');
    const servicePanels = all('[data-service-panel]');
    const servicesPauseButton = document.querySelector('[data-services-pause]');
    const serviceRow = document.querySelector('.service-tabs');
    let servicesPaused = false;
    let serviceIndex = 0;
    let manualUntil = 0;
    let panelUntil = 0;
    let rowVisible = false;
    let cycleWidth = 0;
    let lastFrame = 0;
    let rowFrame = 0;
    let dragging = null;
    let suppressClick = false;
    const clones = [];
    const pauseForInteraction = (duration = 2200) => { manualUntil = performance.now() + duration; };
    const updateServicesPause = () => {
      if (!servicesPauseButton) return;
      const text = servicesPaused ? 'Resume sliding' : 'Pause sliding';
      servicesPauseButton.textContent = text;
      servicesPauseButton.setAttribute('aria-label', text);
      servicesPauseButton.setAttribute('aria-pressed', String(servicesPaused));
    };
    const selectService = (index, focus = false) => {
      if (!serviceTabs.length) return;
      serviceIndex = (index + serviceTabs.length) % serviceTabs.length;
      serviceTabs.forEach((tab,i) => {
        const active = i === serviceIndex;
        tab.setAttribute('aria-selected',String(active));
        tab.tabIndex = active ? 0 : -1;
        tab.classList.toggle('active',active);
      });
      clones.forEach(tab => tab.classList.toggle('active',Number(tab.dataset.serviceClone)===serviceIndex));
      servicePanels.forEach(panel => { panel.hidden = Number(panel.dataset.servicePanel) !== serviceIndex; });
      if (focus) {
        const tab=serviceTabs[serviceIndex];tab.focus({preventScroll:true});
        serviceRow.scrollTo({left:tab.offsetLeft-serviceRow.offsetLeft-(serviceRow.clientWidth-tab.offsetWidth)/2,behavior:reduceMotion.matches?'auto':'smooth'});
      }
    };
    const manualSelection = (index, focus = false) => {
      pauseForInteraction();panelUntil=performance.now()+20000;selectService(index,focus);
    };
    serviceTabs.forEach((tab,index) => {
      tab.addEventListener('click',()=>manualSelection(index));
      tab.addEventListener('keydown',event=>{
        let next;
        if(['ArrowRight','ArrowDown'].includes(event.key))next=serviceIndex+1;
        if(['ArrowLeft','ArrowUp'].includes(event.key))next=serviceIndex-1;
        if(event.key==='Home')next=0;
        if(event.key==='End')next=serviceTabs.length-1;
        if(next===undefined)return;event.preventDefault();manualSelection(next,true);
      });
    });
    servicesPauseButton?.addEventListener('click',()=>{servicesPaused=!servicesPaused;updateServicesPause();});
    if(serviceRow && serviceTabs.length){
      serviceRow.setAttribute('data-lenis-prevent','');
      serviceRow.addEventListener('click',event=>{if(suppressClick){event.preventDefault();event.stopImmediatePropagation();suppressClick=false;}},true);
      const makeClone=(tab,index)=>{
        const clone=tab.cloneNode(true);
        clone.removeAttribute('id');clone.removeAttribute('data-service-tab');clone.removeAttribute('aria-controls');clone.removeAttribute('aria-selected');
        clone.setAttribute('aria-hidden','true');clone.setAttribute('role','presentation');clone.tabIndex=-1;clone.dataset.serviceClone=String(index);
        clone.addEventListener('click',()=>manualSelection(index));clones.push(clone);return clone;
      };
      serviceTabs.forEach((tab,index)=>serviceRow.append(makeClone(tab,index)));
      const leading=document.createDocumentFragment();serviceTabs.forEach((tab,index)=>leading.append(makeClone(tab,index)));serviceRow.prepend(leading);
      const measure=()=>{
        const firstCopy=serviceRow.querySelector('[data-service-clone]');
        cycleWidth=serviceTabs[0].offsetLeft-firstCopy.offsetLeft;
        serviceRow.scrollLeft=cycleWidth;
      };
      requestAnimationFrame(measure);
      window.addEventListener('resize',measure,{passive:true});
      serviceRow.addEventListener('wheel',event=>{
        pauseForInteraction();
        if(Math.abs(event.deltaY)>Math.abs(event.deltaX)&&!event.ctrlKey){event.preventDefault();serviceRow.scrollLeft+=event.deltaY;}
      },{passive:false});
      serviceRow.addEventListener('pointerdown',event=>{
        pauseForInteraction();
        if(event.pointerType==='mouse'&&event.button===0)dragging={id:event.pointerId,x:event.clientX,left:serviceRow.scrollLeft,moved:false};
      });
      serviceRow.addEventListener('pointermove',event=>{
        if(!dragging||event.pointerId!==dragging.id)return;
        const distance=event.clientX-dragging.x;
        if(Math.abs(distance)>5&&!dragging.moved){dragging.moved=true;serviceRow.setPointerCapture(event.pointerId);serviceRow.classList.add('is-dragging');}
        if(dragging.moved){event.preventDefault();serviceRow.scrollLeft=dragging.left-distance;pauseForInteraction();}
      });
      const endDrag=()=>{if(dragging?.moved){suppressClick=true;setTimeout(()=>{suppressClick=false;},0);}dragging=null;serviceRow.classList.remove('is-dragging');pauseForInteraction();};
      serviceRow.addEventListener('pointerup',endDrag);serviceRow.addEventListener('pointercancel',endDrag);
      serviceRow.addEventListener('focusin',()=>pauseForInteraction());
      serviceRow.addEventListener('touchmove',()=>pauseForInteraction(),{passive:true});
      serviceRow.addEventListener('touchend',()=>pauseForInteraction(),{passive:true});
      serviceRow.addEventListener('keydown',()=>pauseForInteraction());
      new IntersectionObserver(([entry])=>{rowVisible=entry.isIntersecting;},{threshold:.1}).observe(serviceRow);
      const animateRow=time=>{
        const elapsed=Math.min(64,time-(lastFrame||time));lastFrame=time;
        const focused=serviceRow.contains(document.activeElement);
        if(rowVisible&&!document.hidden&&!reduceMotion.matches&&!servicesPaused&&!dragging&&!focused&&time>manualUntil&&cycleWidth>0){
          // 18 px/sec: a gentle left-to-right movement, independent of frame rate.
          serviceRow.scrollLeft-=18*elapsed/1000;
          if(serviceRow.scrollLeft<=0)serviceRow.scrollLeft+=cycleWidth;
          if(serviceRow.scrollLeft>=cycleWidth*2)serviceRow.scrollLeft-=cycleWidth;
          if(time>panelUntil){selectService(serviceIndex+1);panelUntil=time+10000;}
        }
        rowFrame=requestAnimationFrame(animateRow);
      };
      rowFrame=requestAnimationFrame(animateRow);
      window.addEventListener('pagehide',()=>cancelAnimationFrame(rowFrame));
      window.addEventListener('pageshow',event=>{if(event.persisted){lastFrame=0;rowFrame=requestAnimationFrame(animateRow);}});
      reduceMotion.addEventListener('change',()=>{clones.forEach(tab=>tab.hidden=reduceMotion.matches);requestAnimationFrame(measure);});
      clones.forEach(tab=>tab.hidden=reduceMotion.matches);
    }
    selectService(0);updateServicesPause();

`;
app=app.slice(0,begin)+replacement+app.slice(end);fs.writeFileSync(root+'app.js',app);
fs.appendFileSync(root+'styles.css','\n/* Slow service glide, with native touch/trackpad and mouse dragging. */\n.service-tabs{scroll-snap-type:none;scrollbar-width:none;cursor:grab;touch-action:pan-x pan-y;overflow-anchor:none}.service-tabs::-webkit-scrollbar{display:none}.service-tabs.is-dragging{cursor:grabbing;user-select:none}.service-tabs .service-tab{scroll-snap-align:none;user-select:none}.service-tab.active{color:#fff;background:var(--accent);border-color:var(--accent)}\n');
console.log('Service row now glides at 18 px/sec, with manual scroll/drag and pause.');
