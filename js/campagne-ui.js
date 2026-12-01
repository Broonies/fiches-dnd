/* Écran « Campagnes » : choisir son pseudo, créer ou rejoindre une campagne, ou rester sur les fiches de l'appareil. */
"use strict";
const campUi = { list: null, err: '', busy: false, loaded: false, code: '', name: '', roleJoin: 'joueur', roleNew: 'joueur',
  pseudo: (() => { try { return localStorage.getItem('pseudo') || ''; } catch (e) { return ''; } })() };

function ecranCampagnes() {
  const U = campUi;
  if (!U.loaded && !U.busy) { U.loaded = true; campCharger(); }
  const roleSel = (k, v) => `<select data-camp="${k}"><option value="joueur" ${v === 'joueur' ? 'selected' : ''}>Joueur</option><option value="mj" ${v === 'mj' ? 'selected' : ''}>MJ</option></select>`;
  const list = U.list === null
    ? `<div class="small muted">${U.busy ? 'Connexion…' : 'Liste indisponible.'}</div>`
    : U.list.length ? U.list.map(c => `<div class="qrow"><div class="t"><b>${esc(c.name)}</b><span>Code ${esc(c.code)} · ${esc(c.pseudo)}${c.role === 'mj' ? ' (MJ)' : ''}</span></div>
        ${campagne && campagne.id === c.id ? '<span class="tag src">ouverte</span>' : ''}<button class="btn sm pri" data-act="campEnter" data-arg="${esc(c.id)}">Ouvrir</button></div>`).join('')
    : '<div class="small muted">Aucune campagne sur cet appareil pour l\'instant.</div>';
  return `<main class="campagnes" style="max-width:640px;margin:0 auto;padding:16px">
    <h1 style="font-family:Cinzel,serif;margin:8px 0 4px">Campagnes</h1>
    <div class="small muted" style="margin-bottom:12px">Les fiches d'une campagne sont partagées avec tout le groupe ; chacun ne modifie que les siennes.</div>
    ${U.err ? `<div class="warnbox">${esc(U.err)}</div>` : ''}
    <div class="card"><h3>Ton pseudo</h3><input data-camp="pseudo" type="text" maxlength="40" value="${esc(U.pseudo)}" placeholder="ex. Perrine" style="width:100%"></div>
    <div class="card"><h3>Mes campagnes</h3>${list}</div>
    <div class="card"><h3>Rejoindre une campagne</h3>
      <div class="row"><input data-camp="code" type="text" maxlength="6" value="${esc(U.code)}" placeholder="Code (6 caractères)" style="flex:1;text-transform:uppercase">${roleSel('roleJoin', U.roleJoin)}
      <button class="btn pri" data-act="campJoin" ${U.busy ? 'disabled' : ''}>Rejoindre</button></div></div>
    <div class="card"><h3>Créer une campagne</h3>
      <div class="row"><input data-camp="name" type="text" maxlength="80" value="${esc(U.name)}" placeholder="Nom de la campagne" style="flex:1">${roleSel('roleNew', U.roleNew)}
      <button class="btn" data-act="campCreate" ${U.busy ? 'disabled' : ''}>Créer</button></div>
      <div class="small muted" style="margin-top:6px">Un code à 6 caractères est créé : donne-le aux autres joueurs.</div></div>
    <div class="card"><h3>Sans campagne</h3>
      <div class="small muted" style="margin-bottom:8px">Fiches enregistrées uniquement sur cet appareil, comme avant.</div>
      <button class="btn" data-act="campLocal">${!campagne && localStorage.getItem('mode-fiches') === 'local' ? 'Revenir aux fiches de l\'appareil' : 'Utiliser les fiches de cet appareil'}</button></div>
  </main>`;
}

async function campCharger() {
  const U = campUi; U.busy = true; U.err = ''; render();
  try { U.list = await mesCampagnes(); } catch (e) { U.list = null; U.err = sbErr(e); }
  U.busy = false; render();
}
function campPseudo() {
  const p = campUi.pseudo.trim();
  if (!p) { campUi.err = 'Choisis d\'abord un pseudo.'; render(); return null; }
  try { localStorage.setItem('pseudo', p); } catch (e) {}
  return p;
}
function campOuvrir(c) {
  try { localStorage.setItem('campagne-active', JSON.stringify(c)); localStorage.setItem('mode-fiches', 'campagne'); sessionStorage.setItem('choisir-perso', '1'); } catch (e) {}
  location.hash = 'combat'; location.reload();
}

Object.assign(A, {
  campOpen() { if (dirty || saving) flush(); ecran = 'campagnes'; campUi.loaded = false; campUi.err = ''; render(); window.scrollTo({ top: 0 }); },
  async campEnter(id) { const c = (campUi.list || []).find(x => x.id === id); if (c) campOuvrir(c); },
  async campJoin() {
    const p = campPseudo(); if (!p) return;
    const code = campUi.code.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) { campUi.err = 'Le code fait 6 lettres ou chiffres.'; return render(); }
    campUi.busy = true; campUi.err = ''; render();
    try { campOuvrir(await rejoindreCampagne(code, p, campUi.roleJoin)); } catch (e) { campUi.err = sbErr(e); campUi.busy = false; render(); }
  },
  async campCreate() {
    const p = campPseudo(); if (!p) return;
    const n = campUi.name.trim();
    if (!n) { campUi.err = 'Donne un nom à la campagne.'; return render(); }
    campUi.busy = true; campUi.err = ''; render();
    try { campOuvrir(await creerCampagne(n, p, campUi.roleNew)); } catch (e) { campUi.err = sbErr(e); campUi.busy = false; render(); }
  },
  campLocal() {
    try { localStorage.removeItem('campagne-active'); localStorage.setItem('mode-fiches', 'local'); } catch (e) {}
    location.hash = 'combat'; location.reload();
  }
});
['campOpen', 'campEnter', 'campJoin', 'campCreate', 'campLocal'].forEach(k => NOUNDO.add(k));

/* Champs de l'écran Campagnes (hors fiche : pas de sauvegarde, pas d'annulation). */
document.getElementById('app').addEventListener('input', e => {
  const k = e.target && e.target.dataset && e.target.dataset.camp; if (!k) return;
  campUi[k] = e.target.value;
}, true);
document.getElementById('app').addEventListener('change', e => {
  const k = e.target && e.target.dataset && e.target.dataset.camp; if (!k) return;
  campUi[k] = e.target.value;
}, true);

/* Liste des fiches de la campagne reçue du serveur : choisir la fiche à afficher. */
function campagneRoster() {
  combatInit();
  setStatus("online");
  // En entrant dans la campagne (ou si elle est vide) : « Choisis ton personnage ».
  let choisir = false; try { choisir = sessionStorage.getItem("choisir-perso") === "1"; sessionStorage.removeItem("choisir-perso"); } catch (e) {}
  if (!roster.length || choisir) { if (!roster.some(x => x.id === curId)) curId = null; if (!(modal && (modal.type === "choix" || modal.type === "chars"))) A.persoChoix(); else render(); return; }
  if (!curId || !roster.some(x => x.id === curId)) {
    const mine = roster.find(x => x.owner === sbUid) || roster[0];
    curId = null; switchChar(mine.id); return;
  }
  if (modal && (modal.type === "chars" || modal.type === "choix")) render();
}
A.importAllPick2 = () => { const f = document.getElementById("importAllFile2"); if (f) f.click(); };
NOUNDO.add("importAllPick2");
