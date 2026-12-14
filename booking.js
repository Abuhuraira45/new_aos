(() => {
const url='https://calendly.com/abuhuraira-javaid24/meeting-with-aos';
let dialog,previousFocus,loading;
function loadWidget(){if(window.Calendly)return Promise.resolve();if(loading)return loading;loading=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://assets.calendly.com/assets/external/widget.js';script.onload=resolve;script.onerror=reject;document.head.append(script)});return loading;}
function close(){dialog.close();document.body.style.overflow='';previousFocus?.focus();}
async function open(event){previousFocus=event.currentTarget;if(!dialog){dialog=document.createElement('dialog');dialog.className='booking-dialog';dialog.setAttribute('data-lenis-prevent','');dialog.setAttribute('aria-labelledby','booking-title');dialog.innerHTML='<div class="booking-toolbar"><h2 id="booking-title">Book a meeting</h2><button class="booking-close" aria-label="Close booking">×</button></div><div class="booking-embed"><div id="booking-embed"><p class="booking-fallback" role="status">Loading available times…</p></div></div>';document.body.append(dialog);dialog.querySelector('.booking-close').addEventListener('click',close);dialog.addEventListener('cancel',event=>{event.preventDefault();close()});dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)close()}});}
dialog.showModal();window.AOSAnalytics?.meetingOpen(event.currentTarget);document.body.style.overflow='hidden';dialog.querySelector('.booking-close').focus();if(dialog.dataset.loaded)return;
try{await loadWidget();const element=dialog.querySelector('#booking-embed');element.replaceChildren();window.Calendly.initInlineWidget({url,parentElement:element});dialog.dataset.loaded='true';}catch{dialog.querySelector('#booking-embed').innerHTML='<p class="booking-fallback">The booking calendar could not load. <a href="'+url+'" target="_blank" rel="noopener noreferrer">Open the booking calendar</a>.</p>';}
}
document.querySelectorAll('[data-book-meeting]').forEach(button=>button.addEventListener('click',open));
})();
