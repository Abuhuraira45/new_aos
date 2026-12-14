(() => {
  'use strict';
  const text = (data,key) => String(data.get(key) || '').trim();
  const quotePayload = data => ({type:'quote',data:{
    full_name:text(data,'full_name'),email:text(data,'email'),
    company:text(data,'company'),phone:text(data,'phone'),
    vessel_category:text(data,'vessel_category'),project_type:text(data,'project_type'),
    length_range:text(data,'length_range'),timeframe:text(data,'timeframe'),
    services:data.getAll('services'),details:text(data,'details')
  }});
  const applicationPayload = data => ({type:'contact',data:{
    name:text(data,'name'),email:text(data,'email'),
    subject:'Career interest — '+text(data,'role'),
    message:[
      'Career interest for future opportunities',
      'Area of interest: '+text(data,'role'),
      text(data,'experience') ? 'Experience: '+text(data,'experience') : '',
      text(data,'portfolio') ? 'CV / portfolio: '+text(data,'portfolio') : '',
      '',text(data,'message')
    ].filter(line=>line!=='').join('\n')
  }});

  const bindForm = (form,buildPayload,requiredText,success) => {
    if (!form) return;
    requiredText.forEach(name=>{
      const field=form.elements.namedItem(name);
      field.addEventListener('input',()=>field.setCustomValidity(''));
    });
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      if(form.dataset.sending==='true') return;
      requiredText.forEach(name=>{
        const field=form.elements.namedItem(name);
        field.setCustomValidity(field.value.trim() ? '' : 'Please complete this field.');
      });
      if(!form.reportValidity()) return;
      const payload=buildPayload(new FormData(form));
      const button=form.querySelector('[type="submit"]');
      const status=form.querySelector('[data-request-status]');
      const originalLabel=button.textContent;
      const controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),20000);
      form.dataset.sending='true';form.setAttribute('aria-busy','true');
      button.disabled=true;button.textContent='Sending…';status.textContent='Sending your request…';
      try {
        const response=await fetch(window.AOS_CONTACT.endpoint,{
          method:'POST',headers:window.AOS_CONTACT.headers,signal:controller.signal,body:JSON.stringify(payload)
        });
        const result=await response.json();
        if(!response.ok || result.success!==true) throw Error('Request not accepted');
        status.textContent=success;form.reset();
        if (form.id === 'quote-form') window.AOSAnalytics?.lead('quote');
      } catch {
        status.textContent='Your request could not be confirmed. Please try again, or email abu_huraira@architectsofthesea.com.';
      } finally {
        clearTimeout(timeout);delete form.dataset.sending;form.removeAttribute('aria-busy');
        button.disabled=false;button.textContent=originalLabel;
      }
    });
  };
  bindForm(document.getElementById('quote-form'),quotePayload,['full_name','details'],
    'Thank you. Your quote request has been submitted. Our team will review your brief.');
  bindForm(document.getElementById('application-form'),applicationPayload,['name','message'],
    'Thank you. Your interest has been sent to our team.');

  const dialog=document.getElementById('application-dialog');
  if(!dialog) return;
  let opener,previousOverflow='';
  const close=()=>{dialog.close();document.body.style.overflow=previousOverflow;opener?.focus();};
  document.querySelectorAll('[data-open-application]').forEach(button=>button.addEventListener('click',()=>{
    opener=button;previousOverflow=document.body.style.overflow;
    dialog.showModal();document.body.style.overflow='hidden';
    dialog.querySelector('input').focus();
  }));
  dialog.querySelector('[data-close-application]').addEventListener('click',close);
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  dialog.addEventListener('click',event=>{
    if(event.target!==dialog) return;
    const rect=dialog.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom) close();
  });
})();
