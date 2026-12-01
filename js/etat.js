/* État de l'application et calculs dérivés */
"use strict";
/* ================= ÉTAT ================= */
const clone = o => JSON.parse(JSON.stringify(o));
function migrate(d){
  if(d && (d.v||1)<2) d=migrateV1(clone(d));
  if(d && d.v<3) d=migrateV2(clone(d));
  if(d && d.v<4) d=migrateV3(clone(d));
  if(d && d.v<5){ d=toFtState(clone(d)); if(d.familiar&&d.familiar.form&&!d.familiar.ref&&BEAST(d.familiar.form)) d.familiar.ref=d.familiar.form; d.v=5; }
  if(d && d.v<6){ d=clone(d); (d.spells||[]).forEach(x=>{ const c=CATALOG.find(k=>k.name===x.name); if(c&&!x.eff&&c.eff){ x.eff=c.eff; if(!x.cast||x.cast==='—') x.cast=c.cast; if(!x.range||x.range==='—') x.range=c.range; if(!x.dur||x.dur==='—') x.dur=c.dur; } });
    if(d.personality&&!d.personality.appearance) d.personality.appearance=DEFAULT.personality.appearance; d.v=6; }
  if(d && d.v<7){ d=clone(d); d.equipment=d.equipment||[];
    if(!d.equipment.some(e=>/pipe/i.test(e.name||''))) d.equipment.push(clone(PIPE));
    d.equipment.forEach(e=>{ if(!e.cat) e.cat=autoCat(e.name); if(e.eq===undefined) e.eq=/\((portée|équipé)\)/i.test(e.name||'')||/^bâton de combat$/i.test(e.name||''); e.name=String(e.name||'').replace(/\s*\((portée|équipé)\)/i,''); });
    d.v=7; }
  if(d && d.v<8){ d=clone(d); if(!(d.spells||[]).some(x=>x.fav)) (d.spells||[]).forEach(x=>{ if(['enchevêtrement','mot de guérison','soins','rayon de lune','peau d\'écorce','poussière d\'étoile'].includes(x.name)) x.fav=true; }); d.v=8; }
  const o = Object.assign(clone(DEFAULT), d || {});
  for (const k of ['stats','saves','hp','armor','profs','choices','coins','personality','death','wp','combat','turn','kit','berries','familiar','res'])
    o[k] = Object.assign(clone(DEFAULT[k]), (d && d[k]) || {});
  if (!o.slotsUsed || typeof o.slotsUsed!=='object') o.slotsUsed = {};
  return o;
}
let S = clone(DEFAULT);
let editing=false, tab='combat', modal=null, confirmKey=null, importText='';
let ref=null, status='connecting', readOnly=false, dirty=false, saving=false, again=false, saveT=null, retried=false, pendingRender=false;

const m = k => Math.floor((statEff(k)-10)/2);
const fmt = n => (n>=0?'+':'')+n;
const pb = () => Math.ceil(S.level/4)+1;
const hpMax = () => S.hp.gains.slice(0,S.level).reduce((a,b)=>a+(+b||0),0) + m('CON')*S.level + (+S.hp.misc||0) + modB('hpMax');
const ac = () => { const a=S.armor; let d=a.dex?m('DEX'):0; if(a.dex && a.maxDex!=='' && a.maxDex!=null) d=Math.min(d,+a.maxDex); return (+a.base||0)+d+(a.shieldOn?(+a.shield||0):0)+(+a.misc||0)+modB('ca'); };
function formData(f){ const b=f.ref?BEAST(f.ref):null; if(b) return {name:b.n,cr:b.cr,ac:b.acn,acTxt:b.ac,speed:b.sp,st:b.st,b,notes:f.notes||'',fly:b.fly};
  return {name:f.name||'Forme',cr:f.cr||'0',ac:+f.ac||0,acTxt:String(f.ac||''),speed:f.speed||'',st:null,b:null,attacks:f.attacks||'',notes:f.notes||'',fly:/vol/.test(f.speed||'')}; }
const formAC = fd => S.level>=3 ? Math.max(fd.ac, 13+m('SAG')) : fd.ac;
const shapeData = () => { if(!S.shape) return null; const f=S.forms.find(f=>formData(f).name===S.shape); return f?formData(f):null; };
const curAC = () => { const fd=shapeData(); return fd?formAC(fd):ac(); };
const castableNow = s => !S.shape || S.level>=18 || s.src===LUNE;
const spellDC = () => 8+pb()+m(castStat())+modB('spellDC');
const exP = () => 2*Math.max(0,Math.min(6,+S.exhaustion||0));
const spellAtk = () => pb()+m(castStat())+modB('spellAtk')-exP();
const speedTxt = t => { const x=Math.max(0,Math.min(6,+S.exhaustion||0)); t=m2ft(t); const sb=modB('speed'); if(sb) t=String(t).replace(/(\d+)\s*ft\b/,(_,n)=>(+n+sb)+' ft'); if(!x) return t; return String(t).replace(/(\d+)\s*ft\b/g,(_,n)=>Math.max(0,(+n)-5*x)+' ft'); };
const CONDITIONS = [
  ['À terre','Déplacement en rampant (coût double). Désavantage à tes attaques. Attaques contre toi : avantage à 1,50 m, désavantage au-delà.'],
  ['Agrippé','Vitesse 0. Désavantage aux attaques contre d\'autres cibles que l\'agrippeur. L\'agrippeur peut te déplacer.'],
  ['Assourdi','Tu ne peux pas entendre ; échec automatique aux tests liés à l\'ouïe.'],
  ['Aveuglé','Échec aux tests liés à la vue. Attaques contre toi avec avantage, les tiennes avec désavantage.'],
  ['Charmé','Tu ne peux pas attaquer le charmeur ; il a l\'avantage à ses tests d\'interaction sociale contre toi.'],
  ['Effrayé','Désavantage aux tests et attaques tant que la source est visible ; tu ne peux pas t\'en approcher.'],
  ['Empoisonné','Désavantage aux jets d\'attaque et aux tests de caractéristique. (Grung : avantage aux JS contre le poison.)'],
  ['Entravé','Vitesse 0. Désavantage à tes attaques et JS de DEX ; attaques contre toi avec avantage.'],
  ['Étourdi','Neutralisé, ne peux pas bouger. Échec aux JS de FOR et DEX ; attaques contre toi avec avantage.'],
  ['Inconscient','Neutralisé, à terre, lâche ce qu\'il tient. Échec aux JS de FOR et DEX ; attaques avec avantage, critiques à 1,50 m.'],
  ['Invisible','Avantage à l\'Initiative et à tes attaques ; attaques contre toi avec désavantage (sauf si on te voit).'],
  ['Neutralisé','Aucune action, action bonus ni réaction. Concentration rompue. Désavantage à l\'Initiative.'],
  ['Paralysé','Neutralisé, vitesse 0. Échec aux JS de FOR et DEX ; attaques avec avantage, critiques à 1,50 m.'],
  ['Pétrifié','Transformé en pierre : neutralisé, résistance à tous les dégâts, immunisé au poison.']
];
const clsKey = () => { const c=String(S.cls||'').trim().toLowerCase(); return CLASS_NAMES.find(k=>k.toLowerCase()===c||k.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')===c.normalize('NFD').replace(/[\u0300-\u036f]/g,''))||null; };
const CL = () => CLASSES[clsKey()]||null;
const isDruid = () => clsKey()==='Druide';
const hasFam = () => isDruid() || S.familiar.active || !!S.familiar.form || S.spells.some(s=>s.name==='appel de familier');
const isGrung = () => /grung/i.test(S.species||'');
const hitDie = () => (CL()&&CL().hd)||8;
const castStat = () => (CL()&&CL().stat)||'SAG';
const prepAt = (l=S.level) => { const c=CL(); return c&&c.prep?c.prep[Math.min(20,Math.max(1,l))]:0; };
const asiLevels = () => (CL()&&CL().asi)||[4,8,12,16];
function classRes(){ const c=CL(); if(!c||!c.res) return []; try{ return c.res(S.level,S).filter(r=>r.max>0); }catch(e){ return []; } }
function classFeats(){
  if(isDruid()) return FEATURES;
  const c=CL(); if(!c) return [];
  const out=[]; const resD={}; classRes().forEach(r=>resD[r.n]=r.d);
  for(let l=1;l<=20;l++){
    (c.f[l]||[]).forEach(([n,d])=>out.push({lv:l,n,d:d||resD[n]||''}));
    if(c.sub&&c.sub.includes(l)) out.push({lv:l,n:l===c.sub[0]?`Sous-classe${S.subclass?' : '+S.subclass:''}`:'Aptitude de sous-classe',d:l===c.sub[0]?'Choisis ta sous-classe ; ses aptitudes arrivent aux niveaux '+c.sub.join(', ')+'. Décris-les dans Aptitudes & traits.':'Voir ta sous-classe dans le Manuel des joueurs.'});
    if(c.asi&&c.asi.includes(l)) out.push({lv:l,n:'Amélioration de caractéristique',d:'Don ou +2 / +1 +1 aux caractéristiques.'});
    if(l===19) out.push({lv:19,n:'Faveur épique',d:'Un don de Faveur épique ou un autre don.'});
  }
  if(clsKey()==='Roublard') out.unshift({lv:1,n:'Attaque sournoise : '+Math.ceil(S.level/2)+'d6',d:'1x/tour avec avantage ou un allié à 5 ft de la cible, arme de finesse ou à distance.'});
  if(clsKey()==='Moine') out.unshift({lv:1,n:'Arts martiaux : d'+by(S.level,[[1,6],[5,8],[11,10],[17,12]]),d:'Attaque à mains nues en action bonus ; DEX pour les attaques sans arme et armes de moine.'});
  return out;
}
const wsMax = (l=S.level) => !isDruid()?0:l<2?0:l<6?2:l<17?3:4;
const formsMax = (l=S.level) => l<2?0:l<4?4:l<8?6:8;
const crMax = (l=S.level) => l>=3?String(Math.floor(l/3)):l>=8?'1':l>=4?'1/2':'1/4';
const cantripMax = (l=S.level) => { const c=CL(); if(!c||!c.cant) return 0; return c.cant(l)+(isDruid()&&S.choices.order==='Mage'?1:0); };
const slotsAt = (l=S.level) => { const c=CL(), L=Math.min(20,Math.max(1,l)); if(!c||!c.cast) return []; if(c.cast==='full') return SLOTS[L]; if(c.cast==='half') return HALF_SLOTS[L]; if(c.cast==='pact') return pactSlots(L); return []; };
const tier = (l=S.level) => l>=17?4:l>=11?3:l>=5?2:1;
const shDie = (l=S.level) => l>=17?'2d6':l>=11?'1d12':l>=5?'1d10':'1d8';
const saveVal = k => m(k)+(S.saves[k]?pb():0)+(k==='CON'&&S.shape&&S.level>=6?m('SAG'):0)+modB('saveAll')+modB('save',k)-exP();
const skillVal = (s,pas) => (pas?0:-exP())+m(s.stat)+(s.exp?2*pb():s.prof?pb():0)+(s.wis&&S.choices.order!=='Gardien'?Math.max(1,m('SAG')):0)+(+s.misc||0)+modB('skill',s.name);
const passive = () => { const p=S.skills.find(s=>s.name==='Perception'); return 10+(p?skillVal(p,true):m('SAG')); };
function dice(a){
  if(a.scale==='shillelagh') return shDie();
  if(a.scale==='cantrip'){ const r=/^(\d+)d(\d+)$/.exec((a.die||'').trim()); if(r) return (r[1]*tier())+'d'+r[2]; }
  return a.die||'';
}
const atkHit = a => a.kind==='spell' ? spellAtk() : m(a.stat)+(a.prof?pb():0)+(+a.misc||0)+modB('atk')-exP();
function atkDmg(a){
  let bonus = 0;
  if(a.kind==='weapon') bonus = m(a.stat)+(+a.dmgMisc||0)+modB('dmg');
  else if(S.level>=7 && S.choices.fury==='potent' && a.scale==='cantrip') bonus = m('SAG');
  return dice(a) + (bonus? (bonus>0?'+':'')+bonus : '');
}

