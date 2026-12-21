throw new Error('Retired generator. Use the static website and the read-only verification tools.');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, 'new_AOS');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const write = (name, text) => fs.writeFileSync(path.join(root, name), text);
let app = read('app.js');
const start = app.indexOf('    // Self-clearing timeouts');
const end = app.indexOf('    const serviceTabs', start);
if (start < 0 || end < 0) throw Error('Autoplay block missing');
app = app.slice(0, start) + `    // Count only active viewing time; pausing preserves the remaining duration.
    const createAutoplay = ({ region, delay, advance, isPaused, onProgress }) => {
      if (!region) return { refresh() {}, reset() {} };
      let visible = false;
      let hovered = region.matches(':hover');
      let elapsed = 0;
      let previous = 0;
      let frame = 0;
      const refresh = () => { previous = 0; };
      const reset = () => { elapsed = 0; onProgress?.(0); refresh(); };
      region.addEventListener('mouseenter', () => { hovered = true; refresh(); });
      region.addEventListener('mouseleave', () => { hovered = false; refresh(); });
      document.addEventListener('visibilitychange', refresh);
      reduceMotion.addEventListener('change', refresh);
      new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; refresh(); }, { threshold: .15 }).observe(region);
      const tick = time => {
        const delta = previous ? Math.min(100, time - previous) : 0;
        previous = time;
        const focused = region.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
        if (visible && !document.hidden && !reduceMotion.matches && !hovered && !focused && !isPaused()) {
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

` + app.slice(end);
app = app.replace('    let panelUntil = performance.now()+10000;\n', '');
app = app.replace('pauseForInteraction();panelUntil=performance.now()+20000;selectService(index,focus);', 'pauseForInteraction();selectService(index,focus);');
app = app.replace('          if(time>panelUntil){selectService(serviceIndex+1);panelUntil=time+10000;}\n', '');
const rowAnchor = '      const animateRow=time=>{';
if (!app.includes(rowAnchor)) throw Error('Department animation missing');
app = app.replace(rowAnchor, `      let previousCenters = new Map();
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
      const animateRow=time=>{`);
app = app.replace('        rowFrame=requestAnimationFrame(animateRow);\n      };', '        if (rowVisible) syncCenter();\n        rowFrame=requestAnimationFrame(animateRow);\n      };');
app = app.replace('      carouselPaused = true;\n      selectSlide(slideIndex + direction);', '      selectSlide(slideIndex + direction);');
app = app.replace('      approachAutoplay.refresh();\n    };\n    document.querySelector(\'[data-slide-next]\')', '      approachAutoplay.reset();\n    };\n    document.querySelector(\'[data-slide-next]\')');
app = app.replace('      region: approach, delay: 10000,', `      region: approach, delay: 10000,
      onProgress: fraction => {
        const progress = document.querySelector('[data-process-progress]');
        if (!progress) return;
        progress.style.transform = 'scaleX(' + fraction + ')';
        const timeline = progress.parentElement;
        const percent = String(Math.round(fraction * 100));
        if (timeline.getAttribute('aria-valuenow') !== percent) timeline.setAttribute('aria-valuenow', percent);
      },`);
const contactStart = app.indexOf("    contactForm?.addEventListener('submit'");
const contactEnd = app.indexOf('    const openHashDetail', contactStart);
if (contactStart < 0 || contactEnd < 0) throw Error('Contact handler missing');
app = app.slice(0, contactStart) + `    contactForm?.addEventListener('submit', async event => {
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

` + app.slice(contactEnd);
write('app.js', app);
let home = read('index.html');
home = home.replace('<div class="carousel-controls">', '<div class="process-timeline" role="progressbar" aria-label="Time until next process image" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span data-process-progress></span></div><div class="carousel-controls">');
write('index.html', home);
for (const page of ['index.html', 'contact.html']) {
  let html = read(page).replace('<script src="./app.js" defer>', '<script src="./contact-config.js" defer></script><script src="./app.js" defer>');
  html = html.replace('<p class="form-note">Opens a draft in your email app.</p>', '<p class="form-note">Send your message directly to our team.</p><p class="form-status" data-form-status role="status" aria-live="polite"></p>');
  html = html.replace('name="name" autocomplete="name"', 'name="name" maxlength="100" autocomplete="name"').replace('name="email" type="email"', 'name="email" maxlength="255" type="email"').replace('name="message" rows="3"', 'name="message" maxlength="8000" rows="3"');
  write(page, html);
}
write('styles.css', read('styles.css') + `
/* Process elapsed-time indicator and contact ribbon continuity. */
.process-timeline{position:absolute;left:34px;right:26px;bottom:12px;height:3px;border-radius:4px;overflow:hidden;background:#ffffff35;z-index:4}
.process-timeline>span{display:block;width:100%;height:100%;background:#9adce1;transform:scaleX(0);transform-origin:left center;will-change:transform}
.contact-marquee>div{gap:0;animation:contact-ribbon-loop 32s linear infinite}
.contact-ribbon-group{display:flex;flex:none;align-items:center;gap:0}
.contact-ribbon-group>span{display:block;flex:none}
@keyframes contact-ribbon-loop{from{transform:translateX(0)}to{transform:translateX(-50%)}}
#contact-form [type=submit]:disabled{opacity:.65;cursor:wait}
.form-status{font-size:.875rem;line-height:1.5;color:#e0f2f3;margin-top:12px;min-height:1.5em}
@media(max-width:700px){.process-timeline{left:24px;right:26px}}
@media(prefers-reduced-motion:reduce){.contact-marquee>div{animation:none}}
`);
console.log('Updated process clock, department centre detection, direct contact and seamless contact ribbon.');
