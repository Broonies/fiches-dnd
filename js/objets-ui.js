/* Objets maison : éditeur, charges, effets actifs. */
"use strict";
const SKILL_NAMES = () => (S.skills || []).map(s => s.name);
function modLigne(i, j, x) {
  const p = `equipment.${i}.mods.${j}`, T = MOD_TYPES.find(t => t[0] === x.t) || MOD_TYPES[0];
  const cle = T[2] === 'stat' ? SEL(p + '.k', SK.map(k => [k, k]))
    : T[2] === 'skill' ? SEL(p + '.k', SKILL_NAMES().map(n => [n, n]))
    : T[2] === 'dmg' ? SEL(p + '.k', MOD_DMG.map(d => [d, d]))
    : T[2] === 'txt' ? I(p + '.k', { ph: x.t === 'adv' ? 'ex. JS contre le poison' : 'ex. Vision dans le noir 18 m' }) : '';
  return `<div class="modrow">${SEL(p + '.t', MOD_TYPES.map(t => [t[0], t[1]]))}${cle}${T[3] ? I(p + '.v', { num: 1, style: 'width:70px', ph: '+1' }) : ''}
    <button class="btn sm danger" data-act="objModDel" data-arg="${i}:${j}" title="Retirer ce modificateur">×</button></div>`;
}
function objetModal() {
  const i = modal.i, e = S.equipment[i];
  if (!e) { modal = null; return ''; }
  const mods = Array.isArray(e.mods) ? e.mods : [], c = e.charges || {};
  const etat = !mods.length ? '' : objetActif(e) ? '<span class="tag ok">actif</span>'
    : `<span class="tag src">inactif : ${!e.eq ? 'non équipé (★)' : 'non harmonisé'}</span>`;
  return `<div class="overlay" data-act="modalBg"><div class="modal objmodal" style="max-width:620px">
    <h2>Objet ${etat}</h2>
    <div class="ed">
      <label class="full">Nom ${I(`equipment.${i}.name`)}</label>
      <label class="full">Description ${I(`equipment.${i}.desc`, { area: 1, rows: 3, ph: 'Ce que fait l\'objet, d\'après le MJ' })}</label>
      <label class="ck" style="display:flex;flex-direction:row;align-items:center;gap:8px">${CB(`equipment.${i}.eq`)} Équipé / porté</label>
      <label class="ck" style="display:flex;flex-direction:row;align-items:center;gap:8px">${CB(`equipment.${i}.attune`)} Demande une harmonisation</label>
      ${e.attune ? `<div class="small">${harmonise(e) ? '◇ Harmonisé' : `Pas harmonisé · <button class="btn sm" data-act="objAttune" data-arg="${i}">Harmoniser</button>`}</div>` : ''}
    </div>
    <div class="sec"><h4>Modificateurs</h4>
      <div class="small muted" style="margin-bottom:6px">Ils s'appliquent à la fiche tant que l'objet est équipé${e.attune ? ' et harmonisé' : ''}. Une valeur négative est possible (malédiction).</div>
      ${mods.map((x, j) => modLigne(i, j, x)).join('') || '<div class="small muted">Aucun modificateur.</div>'}
      <button class="btn sm" data-act="objModAdd" data-arg="${i}" style="margin-top:6px">+ Ajouter un modificateur</button></div>
    <div class="sec"><h4>Charges</h4><div class="row">
      ${SEL(`equipment.${i}.charges.reset`, RECHARGES)}
      ${c.reset ? `<label class="small">Maximum ${I(`equipment.${i}.charges.max`, { num: 1, style: 'width:70px' })}</label><label class="small">Utilisées ${I(`equipment.${i}.charges.used`, { num: 1, style: 'width:70px' })}</label>` : ''}</div></div>
    <div class="sec row" style="justify-content:flex-end"><button class="btn pri" data-act="modalClose">Terminé</button></div>
  </div></div>`;
}
function objBtns(e, i) {
  const c = e.charges || {}, max = +c.max || 0, used = Math.min(+c.used || 0, max);
  const pips = c.reset && max > 0 ? `<button class="btn sm" data-act="objCharge" data-arg="${i}" title="Utiliser une charge (${max - used} restantes)">${max - used}/${max}</button>` : '';
  const actif = Array.isArray(e.mods) && e.mods.length ? (objetActif(e) ? '<span class="tag ok" title="Bonus appliqués à la fiche">actif</span>' : `<span class="tag src" title="Bonus en attente">${!e.eq ? 'rangé' : 'à harmoniser'}</span>`) : '';
  return `<span class="objctl">${actif}${pips}<button class="btn sm" data-act="objOpen" data-arg="${i}" title="Détails, modificateurs et charges" aria-label="Modifier l'objet">${ic('edit',15)}</button></span>`;
}
/* Récapitulatif dans l'écran Combat : résistances, avantages et autres effets d'objets. */
function effetsObjetsCard() {
  const res = modTextes('res'), imm = modTextes('imm'), adv = modTextes('adv'), notes = modTextes('note');
  if (!res.length && !imm.length && !adv.length && !notes.length) return '';
  const li = (l, L) => L.length ? `<div class="small"><b>${l}</b> ${L.map(esc).join(', ')}</div>` : '';
  return `<div class="card"><h3>Effets des objets</h3>${li('Résistance :', res)}${li('Immunité :', imm)}${li('Avantage :', adv)}${li('', notes)}</div>`;
}

Object.assign(A, {
  objOpen(i) { modal = { type: 'objet', i: +i }; render(); },
  objNew() {
    S.equipment.push({ qty: 1, name: 'Objet maison', cat: 'tresor', eq: true, attune: false, desc: '', mods: [{ t: 'ca', v: 1 }], charges: { reset: '', max: 0, used: 0 } });
    commit('🎁 Objet maison ajouté.');
    modal = { type: 'objet', i: S.equipment.length - 1 }; render();
  },
  objModAdd(i) { const e = S.equipment[+i]; if (!e) return; if (!Array.isArray(e.mods)) e.mods = []; e.mods.push({ t: 'stat', k: 'FOR', v: 1 }); commit(); },
  objModDel(a) { const [i, j] = a.split(':').map(Number); const e = S.equipment[i]; if (e && e.mods) { e.mods.splice(j, 1); commit(); } },
  objAttune(i) {
    const e = S.equipment[+i]; if (!e) return;
    if (!Array.isArray(S.attune)) S.attune = ['', '', ''];
    const k = S.attune.findIndex(a => !String(a || '').trim());
    if (k < 0) return toast('Déjà 3 objets harmonisés : libère une place dans le Sac.');
    S.attune[k] = e.name; commit(`◇ Harmonisé : ${e.name}`);
  },
  objCharge(i) {
    const e = S.equipment[+i]; if (!e || !e.charges) return;
    const max = +e.charges.max || 0, used = Math.min(+e.charges.used || 0, max);
    if (used >= max) return toast(`${e.name} : plus de charges (recharge : ${(RECHARGES.find(r => r[0] === e.charges.reset) || [, '?'])[1].toLowerCase()}).`);
    e.charges.used = used + 1;
    commit(`${e.name} : 1 charge utilisée (${max - e.charges.used}/${max})`);
  }
});
['objOpen'].forEach(k => NOUNDO.add(k));

/* La fenêtre de l'objet passe avant les autres fenêtres. */
const renderModalAvantObjets = renderModal;
renderModal = function () { return modal && modal.type === 'objet' ? objetModal() : renderModalAvantObjets(); };

/* Les repos rechargent les objets. */
const reposCourt = A.shortRest, reposLong = A.longRest;
A.shortRest = function (...a) { const L = rechargerObjets('court'); const r = reposCourt.apply(this, a); if (L.length) { addLog('Objets rechargés : ' + L.join(', ')); save(); } return r; };
A.longRest = function (...a) { const L = rechargerObjets('long'); const r = reposLong.apply(this, a); if (L.length) { addLog('Objets rechargés : ' + L.join(', ')); save(); } return r; };
