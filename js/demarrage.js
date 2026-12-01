/* Démarrage */
"use strict";
/* ================= DÉMARRAGE ================= */
if(campagne){ const L=curId&&loadLocal(curId); if(L) S=L; else { curId=null; S=blankChar({name:'…',cls:'Guerrier',level:1,stats:{}}); } }
else { const L=loadLocal(curId); if(L) S=L; else if(curId!=='antwan'){ curId='antwan'; const A=loadLocal('antwan'); if(A) S=A; } }
try{ portrait=localStorage.getItem(portKey(curId))||''; }catch(e){}
ensureRoster();
fetch('portrait.jpg').then(r=>r.ok?r.blob():null).then(b=>{ if(!b) return; const fr=new FileReader(); fr.onload=()=>{ defaultPortrait=String(fr.result).replace(/^data:[^;]*;/,'data:image/jpeg;'); if(!isTyping()) render(); setAppIcon(); }; fr.readAsDataURL(b); }).catch(()=>{});
{ const st=document.createElement('style'); st.textContent=PRINT_CSS.replace(/(^|\})\s*([^{}@]+)\{/g,(m0,a,b)=>a+' '+b.split(',').map(x=>'.ps '+x.trim()).join(',')+'{'); document.head.appendChild(st); }
render();
(async()=>{
  const timer=setTimeout(()=>{ if(status==='connecting'){ setStatus('offline'); toast('Données en ligne injoignables pour l\'instant : modifications gardées sur cet appareil.'); } },10000);
  let db=null;
  if(campagne){ try{ db=await campagneDb(); }catch(e){ clearTimeout(timer); setStatus('offline'); toast('Campagne injoignable : '+sbErr(e)); return; } }
  else { try{ db = window.claude && typeof window.claude.use==='function' ? await window.claude.use('db') : null; }catch(e){ db=null; } }
  try{ downloadsNS = window.claude ? await window.claude.use('downloads') : null; }catch(e){ downloadsNS=null; }
  try{ deskNS = window.claude ? await window.claude.use('desktop') : null; if(deskNS&&deskNS.install){ deskState=await deskNS.install.state(); render(); } if(deskNS&&deskNS.app&&deskNS.app.dock) setAppIcon(); }catch(e){ deskNS=null; }
  if(!db){ clearTimeout(timer); setStatus('offline'); return; }
  dbNS=db;
  try{ rosterRef=db.doc('meta/roster'); rosterRef.onSnapshot(sn=>{ clearTimeout(timer); if(campagne){ const d=sn.data(); roster=(d&&d.list)||[]; cacheRoster(); campagneRoster(); return; } if(sn.metadata.hasPendingWrites) return; const d=sn.exists&&sn.data(); if(d&&Array.isArray(d.list)&&d.list.length){ roster=d.list.filter(x=>x&&typeof x.id==='string'&&/^[a-z0-9-]{1,40}$/i.test(x.id)); ensureRoster(); cacheRoster(); if(modal&&modal.type==='chars') render(); } },()=>{}); }catch(e){}
  attachChar();
})();
