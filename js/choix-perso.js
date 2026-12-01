/* Campagne : « Choisis ton personnage » à l'entrée, et ajout des fiches de cet appareil à la campagne. */
"use strict";
/* Fiches enregistrées sur cet appareil hors campagne (clés locales d'origine). */
function fichesAppareil() {
  let L = [];
  try { L = JSON.parse(localStorage.getItem('roster') || '[]'); } catch (e) {}
  return L.filter(x => x && typeof x.id === 'string').map(x => {
    let data = null;
    try { const raw = localStorage.getItem(x.id === 'antwan' ? 'antwan-sheet' : 'sheet-' + x.id); data = raw ? JSON.parse(raw) : null; } catch (e) {}
    return { ...x, data };
  }).filter(x => x.data && x.data.stats);
}
const ajoutees = () => { try { return JSON.parse(localStorage.getItem(LSK('ajoutees')) || '{}'); } catch (e) { return {}; } };

function choixModal() {
  const miens = roster.filter(x => !x.owner || x.owner === sbUid), autres = roster.filter(x => x.owner && x.owner !== sbUid);
  const deja = ajoutees(), locales = fichesAppareil();
  const ligne = (x, bouton) => `<div class="qrow"><span class="avatar">${esc(String(x.name || '?').slice(0, 1))}</span>
    <div class="t"><b>${esc(x.name)}${x.id === curId ? ' <span class="tag src">ouvert</span>' : ''}</b><span>${esc([x.species, x.cls, x.sub].filter(Boolean).join(' · '))}${x.level ? ' · niv ' + x.level : ''}${x.pseudo && x.owner !== sbUid ? ' · ' + esc(x.pseudo) : ''}</span></div>${bouton}</div>`;
  return `<div class="overlay" data-act="modalBg"><div class="modal" style="max-width:600px">
    <h2>Choisis ton personnage</h2><div class="small muted">${esc(campagne.name)} · code ${esc(campagne.code)}</div>
    <div class="sec" style="border-top:none"><h4>Mes personnages</h4>
      ${miens.map(x => ligne(x, x.id === curId ? '<button class="btn sm" data-act="modalClose">Continuer</button>' : `<button class="btn sm pri" data-act="persoJouer" data-arg="${esc(x.id)}">Jouer</button>`)).join('') || '<div class="small muted">Tu n\'as pas encore de personnage dans cette campagne.</div>'}</div>
    ${locales.length ? `<div class="sec"><h4>Fiches de cet appareil</h4><div class="small muted" style="margin-bottom:6px">Enregistrées hors campagne : ajoute-les pour les jouer ici (une copie est créée en ligne).</div>
      ${locales.map(x => ligne(x, deja[x.id] && roster.some(r => r.id === deja[x.id]) ? `<button class="btn sm" data-act="persoJouer" data-arg="${esc(deja[x.id])}">Déjà ajoutée · Jouer</button>` : `<button class="btn sm pri" data-act="persoAjouter" data-arg="${esc(x.id)}">Ajouter à la campagne</button>`)).join('')}</div>` : ''}
    ${autres.length ? `<div class="sec"><h4>Les autres joueurs</h4>${autres.map(x => ligne(x, `<button class="btn sm" data-act="persoJouer" data-arg="${esc(x.id)}">Voir</button>`)).join('')}</div>` : ''}
    <div class="sec row" style="justify-content:space-between;flex-wrap:wrap;gap:6px">
      <span class="row" style="gap:6px"><button class="btn" data-act="charsOpen">+ Nouveau personnage</button><button class="btn" data-act="importAllPick2">Importer un fichier JSON</button><input type="file" id="importAllFile2" accept=".json,application/json" style="display:none"></span>
      ${curId ? '<button class="btn" data-act="modalClose">Fermer</button>' : ''}</div>
  </div></div>`;
}

Object.assign(A, {
  persoChoix() { modal = { type: 'choix' }; render(); },
  async persoJouer(id) { modal = null; try { sessionStorage.removeItem('choisir-perso'); } catch (e) {} await switchChar(id); },
  async persoAjouter(idLocal) {
    const x = fichesAppareil().find(f => f.id === idLocal); if (!x) return toast('Fiche introuvable sur cet appareil.');
    if (!dbNS) return toast('Campagne pas encore connectée, réessaie dans un instant.');
    const id = newCharId(), data = finirImport(x.data);
    try { localStorage.setItem(sheetKey(id), JSON.stringify(data)); } catch (e) {}
    try { await dbNS.doc(sheetPath(id)).set({ data: clone(data), updatedAt: new Date().toISOString() }); }
    catch (e) { return toast('Ajout impossible : ' + (e.message || 'erreur')); }
    try {
      const por = localStorage.getItem(idLocal === 'antwan' ? 'antwan-portrait' : 'portrait-' + idLocal);
      if (por && /^data:image\//.test(por)) { localStorage.setItem(portKey(id), por); await dbNS.doc(portPath(id)).set({ img: por }); }
    } catch (e) {}
    const m = ajoutees(); m[idLocal] = id; try { localStorage.setItem(LSK('ajoutees'), JSON.stringify(m)); } catch (e) {}
    if (!roster.some(r => r.id === id)) roster.push({ ...summ(id, data), owner: sbUid, pseudo: campagne.pseudo });
    modal = null; try { sessionStorage.removeItem('choisir-perso'); } catch (e) {}
    await switchChar(id); toast(`${data.name} ajouté à la campagne.`);
  }
});
['persoChoix', 'persoJouer', 'persoAjouter'].forEach(k => NOUNDO.add(k));

const renderModalAvantChoix = renderModal;
renderModal = function () { return modal && modal.type === 'choix' ? choixModal() : renderModalAvantChoix(); };
