(() => {
  'use strict';
  if (window.AOSAnalytics) return;
  const enabled = ['architectsofthesea.com', 'www.architectsofthesea.com'].includes(window.location.hostname);
  const pageType = () => {
    const pathname = window.location.pathname.replace(/\/$/, '') || '/';
    if (pathname === '/') return 'home';
    if (pathname.startsWith('/blog/')) return 'article';
    return ({'/projects':'projects','/contact':'contact','/quote':'quote','/blog':'blog','/faq':'faq','/careers':'careers','/privacy-policy':'privacy'})[pathname] || 'other';
  };
  const locationOf = element => element?.closest('footer') ? 'footer'
    : element?.closest('header') ? 'header'
    : element?.closest('.hero') ? 'hero' : 'content';
  // All values are fixed categories. Never copy form fields, link URLs or Calendly payloads.
  function emit(event, fields = {}) {
    try {
      if (!enabled || !window.aosAnalyticsAllowed) return;
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({event, aos_form_type:'', aos_contact_method:'', aos_link_location:'', aos_page_type:pageType(), ...fields});
    } catch { /* Measurement must never interrupt the visitor's action. */ }
  }
  window.AOSAnalytics = Object.freeze({
    lead(type) {
      if (type === 'contact' || type === 'quote') emit('aos_generate_lead', {aos_form_type:type});
    },
    meetingOpen(button) { emit('aos_meeting_open', {aos_link_location:locationOf(button)}); },
  });
  document.addEventListener('click', event => {
    const link = event.target?.closest?.('a[href]');
    if (!link) return;
    let url;
    try { url = new URL(link.getAttribute('href'), window.location.href); } catch { return; }
    const method = url.protocol === 'mailto:' ? 'email'
      : url.protocol === 'https:' && ['wa.me','api.whatsapp.com'].includes(url.hostname) ? 'whatsapp' : null;
    if (method) emit('aos_contact_click', {aos_contact_method:method, aos_link_location:locationOf(link)});
  });
  const scheduled = new Set();
  let scheduledWithoutId = false;
  window.addEventListener('message', event => {
    if (event.origin !== 'https://calendly.com' || event.data?.event !== 'calendly.event_scheduled') return;
    const dialog = document.querySelector('.booking-dialog');
    if (!dialog?.open) return;
    const iframe = dialog.querySelector('#booking-embed iframe');
    if (!iframe || event.source !== iframe.contentWindow) return;
    let source;
    try { source = new URL(iframe.src); } catch { return; }
    if (source.origin !== 'https://calendly.com' || source.pathname !== '/abuhuraira-javaid24/meeting-with-aos') return;
    // Use the opaque identifier only for in-memory deduplication; never transmit it.
    const id = event.data.payload?.event?.uri;
    if (typeof id === 'string' && id) {
      if (scheduled.has(id)) return;
      scheduled.add(id);
    } else {
      if (scheduledWithoutId) return;
      scheduledWithoutId = true;
    }
    emit('aos_meeting_booked');
  });
})();
