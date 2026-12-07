(() => {
  const section = document.querySelector('.worked-cases');
  if (!section) return;

  const controls = section.querySelector('.wc-switch');
  const buttons = Array.from(controls.querySelectorAll('button[aria-controls]'));
  const cases = section.querySelectorAll('.wc-record');

  function showCase(button, write=false) {
    const selectedId = button.getAttribute('aria-controls');
    cases.forEach(record => { record.hidden = record.id !== selectedId; });
    buttons.forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
    if (write) {
      const url=new URL(location.href); url.searchParams.set('worked-case', selectedId);
      let hash='';try{hash=decodeURIComponent(url.hash.slice(1));}catch{}
      if(document.getElementById(hash)?.closest('.wc-record'))url.hash=selectedId;
      if(url.href!==location.href)try{history.pushState(history.state,'',url);}catch{}
    }
  }

  controls.hidden = false;
  buttons.forEach(button => button.addEventListener('click', () => showCase(button, true)));
  function restoreCase(){
    let hash='';try{hash=decodeURIComponent(location.hash.slice(1));}catch{}
    const target=document.getElementById(hash);
    const contained=target?.closest('.wc-record');
    const id=contained?.id||new URLSearchParams(location.search).get('worked-case');
    showCase(buttons.find(button=>button.getAttribute('aria-controls')===id)||buttons[0]);
  }
  window.addEventListener('popstate',restoreCase);
  window.addEventListener('hashchange',restoreCase);restoreCase();

  const reader = section.querySelector('.wc-history');
  if (!reader) return;
  const months = Array.from(reader.querySelectorAll('.wc-months button'));
  function readMonth(button, write=false) {
    months.forEach(month => month.setAttribute('aria-pressed', String(month === button)));
    const {label, original, proposed, why} = button.dataset;
    reader.querySelector('[data-reading-label]').textContent = label;
    reader.querySelector('[data-reading-original]').textContent = original;
    reader.querySelector('[data-reading-proposed]').textContent = proposed;
    reader.querySelector('[data-reading-why]').textContent = why;
    if(write){const url=new URL(location.href);url.searchParams.set('worked-month',String(months.indexOf(button)));if(url.href!==location.href)try{history.pushState(history.state,'',url);}catch{}}
  }
  months.forEach((button, index) => {
    button.addEventListener('click', () => readMonth(button,true));
    button.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowLeft') next = Math.max(index - 1, 0);
      else if (event.key === 'ArrowRight') next = Math.min(index + 1, months.length - 1);
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = months.length - 1;
      else return;
      event.preventDefault();
      months[next].focus();
      readMonth(months[next],true);
    });
  });
  const initialMonth=months.findIndex(button=>button.getAttribute('aria-pressed')==='true');
  function restoreMonth(){const value=new URLSearchParams(location.search).get('worked-month');const index=value!==null&&/^\d+$/.test(value)?Number(value):initialMonth;readMonth(months[index]||months[Math.max(0,initialMonth)]);}
  window.addEventListener('popstate',restoreMonth);restoreMonth();
})();
