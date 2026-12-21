(() => {
  const key = 'aos-analytics-v1';
  let choice;
  try { choice = localStorage.getItem(key); } catch {}
  const panel = document.createElement('section');
  panel.className = 'cookie-panel';
  panel.setAttribute('aria-label', 'Analytics preferences');
  panel.innerHTML = '<p>May we use Google Analytics to understand which pages visitors use? We remember your choice in this browser. <a href="/privacy-policy">Privacy policy</a></p><button type="button" value="no">Decline</button> <button type="button" value="yes">Accept</button>';
  document.body.append(panel);
  const settings = document.querySelector('[data-cookie-settings]');
  function enable() {
    if (window.aosAnalyticsAllowed || !['architectsofthesea.com','www.architectsofthesea.com'].includes(location.hostname)) return;
    window.aosAnalyticsAllowed = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.dataLayer.push({'gtm.start': Date.now(), event: 'gtm.js'});
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-PWZ24SPC';
    document.head.append(script);
  }
  panel.hidden = ['yes','no'].includes(choice);
  if (choice === 'yes') enable();
  settings.addEventListener('click', () => {
    panel.hidden = false;
    panel.querySelector('button').focus();
  });
  panel.addEventListener('click', e => {
    if (e.target.tagName !== 'BUTTON') return;
    choice = e.target.value;
    try { localStorage.setItem(key, choice); } catch {}
    panel.hidden = true;
    if (choice === 'yes') enable();
    else if (window.aosAnalyticsAllowed) {
      window.aosAnalyticsAllowed = false;
      location.reload();
    }
  });
})();
