(() => {
  'use strict';
  const originalTitle = document.title;
  const favicon = document.querySelector('link[rel="icon"]');
  const originalHref = favicon?.getAttribute('href');
  const originalType = favicon?.getAttribute('type');
  let timer = 0;
  let version = 0;
  let badgePromise;
  const reminders = ['⚓ A vessel in mind?', '📐 Shall we design it?', '🌊 Ready to launch?'];

  const getBadgedIcon = () => {
    if (!favicon) return Promise.resolve(null);
    if (badgePromise) return badgePromise;
    badgePromise = new Promise(resolve => {
      const image = new Image();
      image.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 32;
          const context = canvas.getContext('2d');
          if (!context) { resolve(null); return; }
          context.drawImage(image, 0, 0, 32, 32);
          context.beginPath();
          context.arc(26, 6, 5, 0, Math.PI * 2);
          context.fillStyle = '#f59e0b';
          context.fill();
          context.lineWidth = 2;
          context.strokeStyle = '#ffffff';
          context.stroke();
          resolve(canvas.toDataURL('image/png'));
        } catch { resolve(null); }
      };
      image.onerror = () => resolve(null);
      image.src = new URL(originalHref, document.baseURI).href;
    });
    return badgePromise;
  };

  const restore = () => {
    clearTimeout(timer);
    timer = 0;
    version += 1;
    document.title = originalTitle;
    if (favicon) {
      favicon.setAttribute('href', originalHref);
      if (originalType === null) favicon.removeAttribute('type');
      else favicon.setAttribute('type', originalType);
    }
  };

  const sync = () => {
    restore();
    if (!document.hidden) return;
    const currentVersion = version;
    const cycleStart = Date.now() + 10000;
    let showCompany = false;
    const showReminder = () => {
      if (!document.hidden || currentVersion !== version) return;
      const elapsed = Math.max(0, Date.now() - cycleStart);
      const minute = Math.floor(elapsed / 60000) % reminders.length;
      // Alternate what is actually displayed. Deriving this from clock parity
      // can repeatedly select the company name when background timers run late.
      document.title = showCompany ? 'Architects of the Sea' : reminders[minute];
      showCompany = !showCompany;
      timer = setTimeout(showReminder, 5000);
    };
    timer = setTimeout(async () => {
      if (!document.hidden || currentVersion !== version) return;
      showReminder();
      const badge = await getBadgedIcon();
      if (badge && document.hidden && currentVersion === version) {
        favicon.setAttribute('href', badge);
        favicon.setAttribute('type', 'image/png');
      }
    }, 10000);
  };
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', restore);
  window.addEventListener('pageshow', sync);
  sync();
})();
