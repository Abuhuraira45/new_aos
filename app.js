(() => {
  'use strict';

  const start = () => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const desktop = window.matchMedia('(min-width: 1024px)');
    const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
    const all = (selector, root = document) => [...root.querySelectorAll(selector)];
    const body = document.body;
    let lenis = null;
    const syncLenis = () => {
      lenis?.destroy();
      lenis = null;
      if (reduceMotion.matches || typeof window.Lenis !== 'function') return;
      lenis = new window.Lenis({
        smoothWheel: true,
        lerp: 0.1,
        duration: 1.2,
        syncTouch: false,
        autoRaf: true,
        prevent: (node) => Boolean(node.closest?.('.mobile-menu,[data-lenis-prevent]')),
      });
      if (body.classList.contains('menu-open')) lenis.stop();
    };
    window.addEventListener('pagehide', () => { lenis?.destroy(); lenis = null; });
    window.addEventListener('pageshow', (event) => { if (event.persisted) syncLenis(); });

    // Keep whole words together visually and expose the original phrase once.
    all('.hero-title [data-letters]').forEach((element) => {
      const text = element.textContent || '';
      element.setAttribute('aria-label', text);
      const fragment = document.createDocumentFragment();
      let characterIndex = 0;
      text.split(/(\s+)/).forEach((piece) => {
        if (/^\s+$/.test(piece)) {
          fragment.append(document.createTextNode(piece));
          return;
        }
        const word = document.createElement('span');
        word.className = 'letter-word';
        word.style.display = 'inline-block';
        word.style.whiteSpace = 'nowrap';
        word.setAttribute('aria-hidden', 'true');
        [...piece].forEach((character) => {
          const span = document.createElement('span');
          span.className = 'char';
          span.textContent = character;
          span.setAttribute('aria-hidden', 'true');
          span.style.setProperty('--char-index', characterIndex++);
          word.append(span);
        });
        fragment.append(word);
      });
      const accessible = document.createElement('span');
      accessible.className = 'sr-only';
      accessible.textContent = text;
      // Independent of the stylesheet so animation cannot hide the spoken text.
      accessible.style.cssText = 'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0';
      fragment.append(accessible);
      element.replaceChildren(fragment);
    });

    const revealElements = all('.reveal');
    if ('IntersectionObserver' in window && !reduceMotion.matches) {
      const revealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('in-view');
          observer.unobserve(entry.target);
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -60px 0px' });
      revealElements.forEach((element) => revealObserver.observe(element));
    } else {
      revealElements.forEach((element) => element.classList.add('in-view'));
    }

    const scrollCopies = all('.scroll-copy').map((element) => {
      const text = element.textContent || '';
      const fragment = document.createDocumentFragment();
      const words = [];
      text.split(/(\s+)/).forEach((piece) => {
        if (/^\s+$/.test(piece)) {
          fragment.append(document.createTextNode(piece));
          return;
        }
        if (!piece) return;
        const word = document.createElement('span');
        word.className = 'word';
        word.textContent = piece;
        fragment.append(word);
        words.push(word);
      });
      element.replaceChildren(fragment);
      return { element, words };
    });

    const projectSlots = all('.project-slot').map((slot) => ({
      slot, card: slot.querySelector('.project-card'),
    })).filter(({ card }) => card);
    const header = document.querySelector('.header');
    const backTop = document.querySelector('.back-top');
    const footerWordmark = document.querySelector('.footer-wordmark');
    let scrollFrame = 0;

    const layoutFooter = () => {
      if (!footerWordmark || !backTop) return;
      footerWordmark.style.removeProperty('font-size');
      let reserve = 0;
      if (window.innerWidth >= 768) {
        const footer = footerWordmark.closest('.footer');
        const contentRight = footer.getBoundingClientRect().right - parseFloat(getComputedStyle(footer).paddingRight);
        reserve = Math.max(0, contentRight - backTop.getBoundingClientRect().left + 20);
      }
      footerWordmark.style.setProperty('--footer-control-space', `${reserve}px`);
      const naturalWidth = [...footerWordmark.children].reduce((sum, letter) => sum + letter.getBoundingClientRect().width, 0);
      const availableWidth = footerWordmark.clientWidth;
      if (naturalWidth > availableWidth && availableWidth > 0) {
        const fontSize = parseFloat(getComputedStyle(footerWordmark).fontSize);
        footerWordmark.style.fontSize = `${fontSize * availableWidth / naturalWidth * .99}px`;
      }
    };

    const updateScroll = () => {
      scrollFrame = 0;
      const height = window.innerHeight;
      header?.classList.toggle('scrolled', window.scrollY > 30);
      const wordmarkRect = footerWordmark?.getBoundingClientRect();
      const wordmarkVisible = wordmarkRect && wordmarkRect.top < height && wordmarkRect.bottom > 0;
      const showBackTop = window.scrollY > 600;
      backTop?.classList.toggle('visible', showBackTop);
      if (backTop) {
        backTop.setAttribute('aria-hidden', String(!showBackTop));
        backTop.tabIndex = showBackTop ? 0 : -1;
        // Narrow screens retain the full wordmark and place the control above it.
        backTop.style.bottom = window.innerWidth < 768 && wordmarkVisible
          ? `${Math.max(16, height - wordmarkRect.top + 16)}px` : '';
      }
      scrollCopies.forEach(({ element, words }) => {
        const rect = element.getBoundingClientRect();
        const distance = Math.max(1, rect.height + height * 0.2);
        const progress = reduceMotion.matches ? 1 : clamp((height * 0.8 - rect.top) / distance);
        words.forEach((word, index) => {
          const wordProgress = clamp(progress * words.length - index);
          word.style.setProperty('--word-progress', wordProgress.toFixed(3));
          word.classList.toggle('lit', wordProgress > 0.1);
        });
      });
      projectSlots.forEach(({ slot, card }, index) => {
        const rect = slot.getBoundingClientRect();
        const readingTop = (header?.getBoundingClientRect().height || 80) + 16;
        const fitsViewport = rect.height <= height - readingTop - 24;
        const enabled = !reduceMotion.matches && (!desktop.matches || fitsViewport) && index < projectSlots.length - 1;
        // Keep the complete card clear at its reading position. Only start the
        // exit after a further scroll, once its top has passed above the viewport.
        const exitStart = Math.min(-48, height - rect.height - 160);
        const exit = enabled ? clamp((exitStart - rect.top) / Math.max(height * 0.8, rect.height * 0.7)) : 0;
        card.style.setProperty('--exit', exit.toFixed(4));
        card.classList.toggle('is-exiting', exit > 0);
        // Avoid keyboard focus on cards whose scroll exit has made them invisible.
        card.inert = exit >= 0.99;
      });
    };
    const scheduleScroll = () => {
      if (!scrollFrame) scrollFrame = window.requestAnimationFrame(updateScroll);
    };
    window.addEventListener('scroll', scheduleScroll, { passive: true });
    window.addEventListener('resize', () => { layoutFooter(); scheduleScroll(); }, { passive: true });
    reduceMotion.addEventListener('change', () => {
      if (reduceMotion.matches) revealElements.forEach((element) => element.classList.add('in-view'));
      syncLenis();
      scheduleScroll();
    });

    // Lenis smooths wheel input; touch and keyboard retain their native behavior.
    all('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener('click', (event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        let id;
        try { id = decodeURIComponent(anchor.hash.slice(1)); } catch { return; }
        const target = id ? document.getElementById(id) : document.documentElement;
        if (!target) return;
        event.preventDefault();
        closeMenu(false);
        const linkedDetail = target.matches('details') ? target : target.querySelector('details');
        if (linkedDetail) linkedDetail.open = true;
        if (anchor.hash && window.location.hash !== anchor.hash) history.pushState(null, '', anchor.hash);
        if (lenis && !reduceMotion.matches) lenis.scrollTo(target, { offset: 0 });
        else target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
        // Anchor destinations remain keyboard destinations even when scrolling is animated.
        if (!target.hasAttribute('tabindex') && !target.matches('a,button,input,textarea,select,summary')) {
          target.setAttribute('tabindex', '-1');
          target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
        }
        target.focus({ preventScroll: true });
      });
    });

    const menuToggle = document.querySelector('.menu-toggle');
    const mobileMenu = document.getElementById(menuToggle?.getAttribute('aria-controls') || 'mobile-menu');
    const closeMenu = (restoreFocus = true) => {
      if (!mobileMenu || mobileMenu.hidden) return;
      mobileMenu.hidden = true;
      menuToggle?.setAttribute('aria-expanded', 'false');
      body.classList.remove('menu-open');
      lenis?.start();
      if (restoreFocus) menuToggle?.focus();
    };
    const openMenu = () => {
      if (!mobileMenu) return;
      mobileMenu.hidden = false;
      menuToggle?.setAttribute('aria-expanded', 'true');
      body.classList.add('menu-open');
      lenis?.stop();
      mobileMenu.querySelector('a,button,[tabindex="0"]')?.focus();
    };
    menuToggle?.addEventListener('click', () => mobileMenu?.hidden ? openMenu() : closeMenu());
    all('a', mobileMenu || document.createElement('div')).forEach((link) => link.addEventListener('click', () => closeMenu(false)));
    document.addEventListener('keydown', (event) => {
      if (!mobileMenu || mobileMenu.hidden) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu();
      }
      if (event.key !== 'Tab') return;
      const focusable = all('a[href],button:not([disabled]),[tabindex="0"]', mobileMenu).filter((element) => !element.hidden);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    });
    window.matchMedia('(min-width: 1101px)').addEventListener('change', (event) => { if (event.matches) closeMenu(false); });

    // Count only active viewing time; pausing preserves the remaining duration.
    const createAutoplay = ({ region, delay, advance, isPaused, onProgress }) => {
      if (!region) return { refresh() {}, reset() {} };
      const hoverCapable = window.matchMedia('(hover: hover)');
      let visible = false;
      let hovered = hoverCapable.matches && region.matches(':hover');
      let touching = false;
      let elapsed = 0;
      let previous = 0;
      let frame = 0;
      const refresh = () => { previous = 0; };
      const reset = () => { elapsed = 0; onProgress?.(0); refresh(); };
      region.addEventListener('mouseenter', () => { hovered = hoverCapable.matches; refresh(); });
      region.addEventListener('mouseleave', () => { hovered = false; refresh(); });
      region.addEventListener('touchstart', () => { touching = true; refresh(); }, { passive: true });
      const releaseTouch = () => { touching = false; hovered = false; refresh(); };
      window.addEventListener('touchend', releaseTouch, { passive: true });
      window.addEventListener('touchcancel', releaseTouch, { passive: true });
      hoverCapable.addEventListener('change', () => { hovered = hoverCapable.matches && region.matches(':hover'); refresh(); });
      document.addEventListener('visibilitychange', refresh);
      reduceMotion.addEventListener('change', refresh);
      new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; refresh(); }, { threshold: .15 }).observe(region);
      const tick = time => {
        const delta = previous ? Math.min(100, time - previous) : 0;
        previous = time;
        const focused = region.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
        if (visible && !document.hidden && !reduceMotion.matches && !hovered && !touching && !focused && !isPaused()) {
          elapsed += delta;
          if (elapsed >= delay) { elapsed %= delay; advance(); }
          onProgress?.(elapsed / delay);
        }
        frame = requestAnimationFrame(tick);
      };
      onProgress?.(0);
      frame = requestAnimationFrame(tick);
      window.addEventListener('pagehide', () => cancelAnimationFrame(frame));
      window.addEventListener('pageshow', event => { if (event.persisted) { refresh(); frame = requestAnimationFrame(tick); } });
      return { refresh, reset };
    };

    const serviceTabs = all('[data-service-tab]');
    const servicePanels = all('[data-service-panel]');
    const servicesPauseButton = document.querySelector('[data-services-pause]');
    const serviceRow = document.querySelector('.service-tabs');
    let servicesPaused = false;
    let serviceIndex = 0;
    let manualUntil = 0;
    let rowVisible = false;
    let cycleWidth = 0;
    let glidePosition = NaN;
    let lastFrame = 0;
    let rowFrame = 0;
    let dragging = null;
    let suppressClick = false;
    const clones = [];
    const pauseForInteraction = (duration = 2200) => { manualUntil = performance.now() + duration;glidePosition=NaN; };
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
      pauseForInteraction();selectService(index,focus);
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
    servicesPauseButton?.addEventListener('click',()=>{servicesPaused=!servicesPaused;glidePosition=NaN;updateServicesPause();});
    if(serviceRow && serviceTabs.length){
      serviceRow.setAttribute('data-lenis-prevent','');
      serviceRow.addEventListener('click',event=>{if(suppressClick){event.preventDefault();event.stopImmediatePropagation();suppressClick=false;}},true);
      const makeClone=(tab,index)=>{
        const clone=tab.cloneNode(true);
        clone.removeAttribute('id');clone.removeAttribute('data-service-tab');clone.removeAttribute('aria-controls');clone.removeAttribute('aria-selected');
        clone.setAttribute('aria-hidden','true');clone.setAttribute('role','presentation');clone.tabIndex=-1;clone.dataset.serviceClone=String(index);
        clone.addEventListener('mousedown',event=>event.preventDefault());clone.addEventListener('click',()=>manualSelection(index));clones.push(clone);return clone;
      };
      serviceTabs.forEach((tab,index)=>serviceRow.append(makeClone(tab,index)));
      const leading=document.createDocumentFragment();serviceTabs.forEach((tab,index)=>leading.append(makeClone(tab,index)));serviceRow.prepend(leading);
      const measure=()=>{
        if(reduceMotion.matches){cycleWidth=0;serviceRow.scrollLeft=0;glidePosition=0;return;}
        const firstCopy=serviceRow.querySelector('[data-service-clone]');
        cycleWidth=serviceTabs[0].offsetLeft-firstCopy.offsetLeft;
        serviceRow.scrollLeft=cycleWidth;glidePosition=cycleWidth;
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
      let previousCenters = new Map();
      let previousScroll = NaN;
      const syncCenter = () => {
        const center = document.documentElement.clientWidth / 2;
        const items = [...serviceRow.children].filter(item => item.matches('.service-tab') && !item.hidden);
        const centers = new Map(items.map(item => { const rect = item.getBoundingClientRect(); return [item, rect.left + rect.width / 2 - center]; }));
        const jump = !Number.isFinite(previousScroll) || Math.abs(serviceRow.scrollLeft - previousScroll) > Math.max(100, cycleWidth / 2);
        let crossing;
        for (const [item, distance] of centers) {
          const before = previousCenters.get(item);
          if (!jump && before !== undefined && ((before < 0 && distance >= 0) || (before > 0 && distance <= 0))) crossing = item;
        }
        if (jump && centers.size) crossing = [...centers].sort((a,b) => Math.abs(a[1]) - Math.abs(b[1]))[0][0];
        if (crossing) {
          const index = Number(crossing.dataset.serviceTab ?? crossing.dataset.serviceClone);
          if (index !== serviceIndex) selectService(index);
        }
        previousCenters = centers;
        previousScroll = serviceRow.scrollLeft;
      };
      const animateRow=time=>{
        const elapsed=Math.min(64,time-(lastFrame||time));lastFrame=time;
        const focused=serviceRow.contains(document.activeElement)&&document.activeElement.matches(':focus-visible');
        if(rowVisible&&!document.hidden&&!reduceMotion.matches&&!servicesPaused&&!dragging&&!focused&&time>manualUntil&&cycleWidth>0){
          // 18 px/sec: a gentle left-to-right movement, independent of frame rate.
          if(!Number.isFinite(glidePosition))glidePosition=serviceRow.scrollLeft;
          glidePosition-=18*elapsed/1000;
          if(glidePosition<=0)glidePosition+=cycleWidth;
          if(glidePosition>=cycleWidth*2)glidePosition-=cycleWidth;
          serviceRow.scrollLeft=glidePosition;
        }
        if (rowVisible) syncCenter();
        rowFrame=requestAnimationFrame(animateRow);
      };
      rowFrame=requestAnimationFrame(animateRow);
      window.addEventListener('pagehide',()=>cancelAnimationFrame(rowFrame));
      window.addEventListener('pageshow',event=>{if(event.persisted){lastFrame=0;rowFrame=requestAnimationFrame(animateRow);}});
      reduceMotion.addEventListener('change',()=>{clones.forEach(tab=>tab.hidden=reduceMotion.matches);requestAnimationFrame(measure);});
      clones.forEach(tab=>tab.hidden=reduceMotion.matches);
    }
    selectService(0);updateServicesPause();

    const approach = document.getElementById('approach');
    const slides = all('.approach-slide[data-slide]');
    const pauseButton = document.querySelector('[data-carousel-pause]');
    let slideIndex = Math.max(0, slides.findIndex((slide) => !slide.hidden));
    let carouselPaused = false;
    const updatePause = () => {
      if (!pauseButton) return;
      pauseButton.setAttribute('aria-pressed', String(carouselPaused));
      const text = carouselPaused ? 'Resume autoplay' : 'Pause autoplay';
      pauseButton.setAttribute('aria-label', text);
      const label = pauseButton.querySelector('[data-pause-label]');
      if (label) label.textContent = text;
      else if (!pauseButton.querySelector('svg')) pauseButton.textContent = text;
    };
    const selectSlide = (index) => {
      if (!slides.length) return;
      slideIndex = (index + slides.length) % slides.length;
      slides.forEach((slide, current) => { slide.hidden = current !== slideIndex; });
      all('.slide-count').forEach((count) => {
        count.textContent = `${String(slideIndex + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
      });
    };
    const manualSlide = (direction) => {
      selectSlide(slideIndex + direction);
      updatePause();
      approachAutoplay.reset();
    };
    document.querySelector('[data-slide-next]')?.addEventListener('click', () => manualSlide(1));
    document.querySelector('[data-slide-prev]')?.addEventListener('click', () => manualSlide(-1));
    approach?.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      if (event.target.matches('input,textarea,select')) return;
      event.preventDefault();
      manualSlide(event.key === 'ArrowRight' ? 1 : -1);
    });
    pauseButton?.addEventListener('click', () => {
      carouselPaused = !carouselPaused;
      updatePause();
      approachAutoplay.refresh();
    });
    selectSlide(slideIndex);
    updatePause();
    const approachAutoplay = createAutoplay({
      region: approach, delay: 10000,
      onProgress: fraction => {
        const progress = document.querySelector('[data-process-progress]');
        if (!progress) return;
        progress.style.transform = 'scaleX(' + fraction + ')';
        const timeline = progress.parentElement;
        const percent = String(Math.round(fraction * 100));
        if (timeline.getAttribute('aria-valuenow') !== percent) timeline.setAttribute('aria-valuenow', percent);
      },
      advance: () => selectSlide(slideIndex + 1), isPaused: () => carouselPaused || slides.length < 2,
    });

    const timeElement = document.getElementById('local-time');
    if (timeElement) {
      const formatter = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Karachi', hour: '2-digit', minute: '2-digit', second: '2-digit',
      });
      let clockTimer = 0;
      const tick = () => {
        clearTimeout(clockTimer);
        if (document.hidden) return;
        timeElement.textContent = formatter.format(new Date());
        clockTimer = window.setTimeout(tick, 1000 - Date.now() % 1000);
      };
      document.addEventListener('visibilitychange', tick);
      tick();
    }

    const contactForm = document.getElementById('contact-form');
    ['name', 'message'].forEach((fieldName) => {
      const field = contactForm?.elements.namedItem(fieldName);
      field?.addEventListener('input', () => field.setCustomValidity(''));
    });
    contactForm?.addEventListener('submit', async event => {
      event.preventDefault();
      if (contactForm.dataset.sending === 'true') return;
      ['name', 'message'].forEach(fieldName => {
        const field = contactForm.elements.namedItem(fieldName);
        field.setCustomValidity(field.value.trim() ? '' : (fieldName === 'name' ? 'Please enter your name.' : 'Please enter a message.'));
      });
      if (!contactForm.reportValidity()) return;
      const data = Object.fromEntries(new FormData(contactForm));
      const button = contactForm.querySelector('[type="submit"]');
      const label = button.textContent;
      const status = contactForm.querySelector('[data-form-status]');
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20000);
      contactForm.dataset.sending = 'true';
      button.disabled = true;
      button.textContent = 'Sending…';
      contactForm.setAttribute('aria-busy', 'true');
      status.textContent = 'Sending your message…';
      try {
        const response = await fetch(window.AOS_CONTACT.endpoint, {
          method: 'POST', signal: controller.signal,
          headers: window.AOS_CONTACT.headers,
          body: JSON.stringify({ type: 'contact', data: {
            name: String(data.name).trim(), email: String(data.email).trim(),
            subject: 'Vessel design enquiry from ' + String(data.name).trim(),
            message: String(data.message).trim()
          } })
        });
        const result = await response.json();
        if (!response.ok || result.success !== true) throw Error('Submission failed');
        status.textContent = 'Thank you. Your message has been submitted to our team.';
        window.AOSAnalytics?.lead('contact');
        contactForm.reset();
      } catch {
        status.textContent = 'Your message could not be confirmed. Please try again, or email abu_huraira@architectsofthesea.com.';
      } finally {
        clearTimeout(timeout);
        delete contactForm.dataset.sending;
        contactForm.removeAttribute('aria-busy');
        button.disabled = false;
        button.textContent = label;
      }
    });

    // Repeat complete text groups so the ribbon wraps at an identical position.
    all('.contact-marquee').forEach(ribbon => {
      const track = ribbon.firstElementChild;
      const source = track?.querySelector('span');
      if (!source) return;
      const text = source.cloneNode(true);
      const rebuild = () => {
        const group = document.createElement('div');
        group.className = 'contact-ribbon-group';
        group.append(text.cloneNode(true));
        track.replaceChildren(group);
        while (group.getBoundingClientRect().width < ribbon.clientWidth + 1) group.append(text.cloneNode(true));
        const duplicate = group.cloneNode(true);
        duplicate.setAttribute('aria-hidden', 'true');
        track.append(duplicate);
      };
      rebuild();
      document.fonts.ready.then(rebuild);
      new ResizeObserver(rebuild).observe(ribbon);
    });

    const openHashDetail = () => {
      let id;
      try { id = decodeURIComponent(window.location.hash.slice(1)); } catch { return; }
      const target = document.getElementById(id);
      const detail = target?.matches('details') ? target : target?.querySelector('details');
      if (detail) detail.open = true;
    };
    window.addEventListener('hashchange', openHashDetail);
    openHashDetail();
    syncLenis();
    layoutFooter();
    document.fonts.ready.then(() => { layoutFooter(); scheduleScroll(); });
    updateScroll();
    body.classList.add('motion-ready');
    requestAnimationFrame(() => requestAnimationFrame(() => body.classList.add('is-loaded')));
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
