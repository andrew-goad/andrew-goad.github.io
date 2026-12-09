/* Presentation-only context for retained recorded Enterprise evidence. */
(()=>{"use strict";function update(){const q=new URLSearchParams(location.hash.slice(1)),group=q.get('group')||'CG18',a=document.getElementById('r1-cg18-attribution'),c=document.getElementById('r1-40465-trace');if(a)a.hidden=group!=='CG18';if(c)c.hidden=!(group==='CG18'&&q.get('app')==='APP-00040465');}
const later=()=>requestAnimationFrame(update);addEventListener('hashchange',later);addEventListener('popstate',later);document.addEventListener('change',later);document.addEventListener('click',later);update();
document.querySelectorAll('a').forEach(a=>{if(a.textContent.trim()==='Return to the A-003 investigation')a.textContent='Return to the reconciliation overview';});
})();
