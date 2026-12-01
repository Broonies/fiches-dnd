/* Vue combat du personnage : « Que m'arrive-t-il ? » (Dégâts, Soin, Boost, Autre / environnement)
   et « Noter un jet ». Le joueur reporte lui-même ce qui se passe ; l'appli applique les règles 2024. */
"use strict";
const TYPES_DEGATS = ['Acide', 'Contondant', 'Feu', 'Force', 'Foudre', 'Froid', 'Nécrotique', 'Perforant', 'Poison', 'Psychique', 'Radiant', 'Tonnerre', 'Tranchant'];
const BOOSTS = [['Bénédiction', '+1d4 aux jets d\'attaque et de sauvegarde', 10], ['Hâte', '+2 CA, Avantage aux JS de DEX, vitesse ×2, une action en plus', 10],
  ['Bouclier de la foi', '+2 CA', 100], ['Inspiration bardique', 'Un dé à ajouter à un test d20', 100], ['Héroïsme', 'Immunisé à Effrayé, PV temporaires à chaque tour', 10],
  ['Protection contre le mal et le bien', 'Protégé contre aberrations, céleste, élémentaires, fées, fiélons, morts-vivants', 100],
  ['Aide', '+5 PV max et actuels', 4800], ['Rage', 'Résistance contondant/perforant/tranchant, bonus aux dégâts de FOR', 100]];
const JETS = ['Attaque', 'Dégâts', 'Jet de sauvegarde', 'Test / compétence', 'Initiative', 'Concentration', 'Autre'];
const SAUVES = [['FOR', 'Force'], ['DEX', 'Dextérité'], ['CON', 'Constitution'], ['INT', 'Intelligence'], ['SAG', 'Sagesse'], ['CHA', 'Charisme']];

/* ---------- Règles ---------- */
function subirDegats(n, o) {
  const wasDown = S.hp.current <= 0, t = Math.min(+S.hp.temp || 0, n), d = n - t, before = S.hp.current;
  S.hp.temp = (+S.hp.temp || 0) - t; S.hp.current = Math.max(0, before - d);
  const notes = [];
  if (t) notes.push(`${t} absorbés par les PV temporaires`);
  if (wasDown && n > 0) {
    S.death.f = Math.min(3, (+S.death.f || 0) + (o.crit ? 2 : 1));
    notes.push(`échec${o.crit ? 's' : ''} au jet contre la mort (${S.death.f}/3)${S.death.f >= 3 ? ' : mort 💀' : ''}`);
  } else if (S.hp.current === 0) {
    notes.push(d - before >= hpMax() ? 'mort instantanée (dégâts massifs) 💀' : 'À terre ! Jets contre la mort');
  }
  if (S.conc && n > 0 && S.hp.current > 0) { S.lastDC = Math.min(30, Math.max(10, Math.floor(n / 2))); notes.push(`Concentration : JS CON DD ${S.lastDC}`); }
  return notes;
}
function modifDegats(n, mod) { return mod === 'res' ? Math.floor(n / 2) : mod === 'vul' ? n * 2 : mod === 'imm' ? 0 : n; }

/* ---------- Actions ---------- */
Object.assign(A, {
  actOpen(kind) { if (readOnly) return toast('Fiche d\'un autre joueur : lecture seule.'); modal = { type: 'act', kind: kind || 'degats', mod: 'normal', dtype: 'Tranchant', sv: 'DEX', jet: 'Attaque', dur: '10', soinMode: 'soin' }; render(); },
  actTab(k) { if (modal && modal.type === 'act') { modal.kind = k; render(); } },
  actPick(a) { const [k, v] = a.split('|'); if (modal) { modal[k] = v; if (k === 'boost') { const b = BOOSTS.find(x => x[0] === v); if (b) { modal.bnote = b[1]; modal.dur = String(b[2]); } } render(); } },
  actDegats() {
    const M = modal, brut = parseInt(M.n, 10);
    if (!(brut >= 0)) return toast('Indique le nombre de dégâts.');
    const n = modifDegats(brut, M.mod), mods = { res: 'résistance', vul: 'vulnérabilité', imm: 'immunité' };
    const notes = subirDegats(n, { crit: !!M.crit });
    modal = null;
    commit(`💥 ${n} dégâts${M.dtype ? ' ' + M.dtype.toLowerCase() : ''}${M.src ? ' (' + M.src.trim() + ')' : ''}${M.mod !== 'normal' ? ` · ${mods[M.mod]} : ${brut} → ${n}` : ''}${M.crit ? ' · critique' : ''} → ${S.hp.current}/${hpMax()} PV${notes.length ? ' · ' + notes.join(' · ') : ''}`);
  },
  actSoin() {
    const M = modal, n = parseInt(M.n, 10);
    if (!(n > 0)) return toast('Indique le nombre de PV.');
    modal = null;
    if (M.soinMode === 'temp') {
      const avant = +S.hp.temp || 0; S.hp.temp = Math.max(avant, n);
      return commit(`🛡 ${n} PV temporaires${M.src ? ' (' + M.src.trim() + ')' : ''}${avant > n ? ` · tu gardes tes ${avant} actuels (ils ne se cumulent pas)` : ''}`);
    }
    if (S.hp.current === 0) S.death = { s: 0, f: 0 };
    const avant = S.hp.current; S.hp.current = Math.min(hpMax(), S.hp.current + n);
    commit(`💚 +${S.hp.current - avant} PV${M.src ? ' (' + M.src.trim() + ')' : ''} → ${S.hp.current}/${hpMax()}${avant === 0 ? ' · debout !' : ''}`);
  },
  actBoost() {
    const M = modal, nom = (M.boost || '').trim(), dur = parseInt(M.dur, 10) || 10;
    if (!nom) return toast('Donne un nom au boost.');
    modal = null;
    addEffect(nom + (M.bnote ? ' — ' + M.bnote.trim() : ''), dur, 'boost');
    commit(`✨ ${nom}${M.src ? ' (par ' + M.src.trim() + ')' : ''}${M.bnote ? ' : ' + M.bnote.trim() : ''} · ${dureeTxt(dur)}`);
  },
  actSauve() {
    const M = modal, res = parseInt(M.res, 10), dd = parseInt(M.dd, 10);
    if (isNaN(res)) return toast('Indique le résultat de ton jet.');
    const ok = isNaN(dd) ? null : res >= dd;
    modal = null;
    commit(`🎲 JS ${M.sv}${isNaN(dd) ? '' : ' DD ' + dd} : ${res}${ok === null ? '' : ok ? ' → réussi' : ' → raté'}${M.src ? ' (' + M.src.trim() + ')' : ''}`);
  },
  actEnv() {
    const M = modal, nom = (M.env || '').trim();
    if (!nom) return toast('Décris l\'effet ou l\'environnement.');
    const dur = parseInt(M.dur, 10); modal = null;
    if (dur > 0) addEffect(nom, dur, 'env');
    commit(`🌫 ${nom}${dur > 0 ? ' · ' + dureeTxt(dur) : ''}`);
  },
  jetOpen() { if (readOnly) return toast('Fiche d\'un autre joueur : lecture seule.'); modal = { type: 'jet', jet: 'Attaque' }; render(); },
  async jetNote() {
    const M = modal, res = parseInt(M.res, 10);
    if (isNaN(res)) return toast('Indique le résultat.');
    const nat = M.nat === '20' ? ' · 20 naturel !' : M.nat === '1' ? ' · 1 naturel…' : '';
    modal = null;
    commit(`🎲 ${M.jet}${M.lib ? ' (' + M.lib.trim() + ')' : ''} : ${res}${nat}`);
    if (M.jet === 'Initiative' && campagne && typeof dansCombat === 'function' && dansCombat()) {
      const sb = await sbReady();
      await sb.from('combat_participants').update({ initiative: Math.max(-10, Math.min(99, res)) }).eq('combat_id', combat.id).eq('character_id', curId);
    }
  }
});
['actOpen', 'actTab', 'actPick', 'jetOpen'].forEach(k => NOUNDO.add(k));
const dureeTxt = r => r >= 4800 ? '8 h' : r >= 600 ? Math.round(r / 600) + ' h' : r >= 100 ? '10 min' : r >= 10 ? Math.round(r / 10) + ' min' : r + ' round' + (r > 1 ? 's' : '');

/* ---------- Affichage ---------- */
function actCard() {
  if (readOnly) return '';
  const b = (k, ic2, l, cls) => `<button class="btn big act-${cls}" data-act="actOpen" data-arg="${k}">${ic2} ${l}</button>`;
  return `<div class="card actcard"><h3>Que t'arrive-t-il ?</h3>
    <div class="actgrid">${b('degats', ic('sword', 17), 'Dégâts', 'dmg')}${b('soin', ic('plus', 17), 'Soin', 'heal')}${b('boost', ic('spark', 17), 'Boost', 'boost')}${b('autre', ic('drop', 17), 'Autre / environnement', 'env')}</div>
    <button class="btn" data-act="jetOpen" style="width:100%;margin-top:8px;justify-content:center">${ic('dice', 16)} Noter un jet de dés</button></div>`;
}
function actModal() {
  const M = modal, k = M.kind;
  const tabs = [['degats', 'Dégâts'], ['soin', 'Soin'], ['boost', 'Boost'], ['autre', 'Autre']].map(([v, l]) => `<button class="${k === v ? 'act' : ''}" data-act="actTab" data-arg="${v}">${l}</button>`).join('');
  const inp = (key, ph, type, extra) => `<input data-mbind="${key}" type="${type || 'text'}" value="${esc(M[key] || '')}" placeholder="${esc(ph)}" ${extra || ''}>`;
  const choix = (key, opts) => `<div class="radio">${opts.map(([v, l]) => `<button class="btn sm ${String(M[key]) === String(v) ? 'on' : ''}" data-act="actPick" data-arg="${key}|${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
  let corps = '';
  if (k === 'degats') corps = `
    <label>Dégâts reçus ${inp('n', 'ex. 13', 'number', 'min="0" inputmode="numeric" autofocus')}</label>
    <label>Type <select data-mbind="dtype">${TYPES_DEGATS.map(t => `<option ${M.dtype === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <label>Source ${inp('src', 'ex. Gobelin, piège…')}</label>
    <div><span class="small muted">Modificateur</span>${choix('mod', [['normal', 'Normal'], ['res', 'Résistance ½'], ['vul', 'Vulnérabilité ×2'], ['imm', 'Immunité']])}</div>
    <label class="ck" style="display:flex;flex-direction:row;align-items:center;gap:8px"><input type="checkbox" data-mbind="crit" ${M.crit ? 'checked' : ''} style="width:auto;flex:none"> <span>Coup critique (compte pour 2 échecs si tu es à terre)</span></label>
    <div class="small muted">PV : ${S.hp.current}/${hpMax()}${S.hp.temp ? ` (+${S.hp.temp} temp., absorbés en premier)` : ''}${S.conc ? ` · concentration sur ${esc(S.conc)}` : ''}</div>
    <div class="row" style="justify-content:flex-end"><button class="btn pri b-dmg" data-act="actDegats">Appliquer les dégâts</button></div>`;
  else if (k === 'soin') corps = `
    ${choix('soinMode', [['soin', 'Points de vie'], ['temp', 'PV temporaires']])}
    <label>${M.soinMode === 'temp' ? 'PV temporaires' : 'PV rendus'} ${inp('n', 'ex. 8', 'number', 'min="1" inputmode="numeric" autofocus')}</label>
    <label>Source ${inp('src', 'ex. Mot de guérison d\'Aria, potion…')}</label>
    <div class="small muted">${M.soinMode === 'temp' ? 'Les PV temporaires ne se cumulent pas : tu gardes le plus haut des deux.' : `PV : ${S.hp.current}/${hpMax()}${S.hp.current === 0 ? ' · te remettre debout efface tes jets contre la mort' : ''}`}</div>
    <div class="row" style="justify-content:flex-end"><button class="btn pri b-heal" data-act="actSoin">Appliquer</button></div>`;
  else if (k === 'boost') corps = `
    <div class="radio" style="flex-wrap:wrap">${BOOSTS.map(([n]) => `<button class="btn sm ${M.boost === n ? 'on' : ''}" data-act="actPick" data-arg="boost|${esc(n)}">${esc(n)}</button>`).join('')}</div>
    <label>Nom ${inp('boost', 'ex. Bénédiction')}</label>
    <label>Effet ${inp('bnote', 'ex. +1d4 aux attaques et JS')}</label>
    <label>Lancé par ${inp('src', 'ex. Aria')}</label>
    <div><span class="small muted">Durée</span>${choix('dur', [['1', '1 round'], ['10', '1 min'], ['100', '10 min'], ['600', '1 h'], ['4800', '8 h']])}</div>
    <div class="row" style="justify-content:flex-end"><button class="btn pri" data-act="actBoost">Ajouter le boost</button></div>`;
  else corps = `
    <div class="sec" style="border-top:none;padding-top:0"><h4>États</h4><div class="row" style="flex-wrap:wrap">${CONDITIONS.map(([c]) => `<button class="btn sm ${S.conditions.includes(c) ? 'on' : ''}" data-act="cond" data-arg="${esc(c)}">${esc(c)}</button>`).join('')}</div></div>
    <div class="sec"><h4>Jet de sauvegarde demandé</h4>
      ${choix('sv', SAUVES.map(([c]) => [c, `${c} ${fmt(saveVal(c))}`]))}
      <div class="row">${inp('dd', 'DD', 'number', 'style="width:80px"')}${inp('res', 'Ton résultat', 'number', 'style="width:120px"')}${inp('src', 'Cause (ex. Boule de feu)')}<button class="btn" data-act="actSauve">Noter</button></div></div>
    <div class="sec"><h4>Environnement ou autre effet</h4>
      <div class="row">${inp('env', 'ex. Obscurité, terrain difficile, sous l\'eau…')}</div>
      ${choix('dur', [['0', 'Sans durée'], ['1', '1 round'], ['10', '1 min'], ['100', '10 min']])}
      <div class="row" style="justify-content:flex-end"><button class="btn" data-act="actEnv">Ajouter</button></div></div>`;
  return `<div class="overlay" data-act="modalBg"><div class="modal actmodal" style="max-width:560px">
    <div class="tabs" style="margin-bottom:10px">${tabs}</div><div class="ed">${corps}</div>
    <div class="sec row" style="justify-content:flex-end"><button class="btn" data-act="modalClose">Fermer</button></div></div></div>`;
}
function jetModal() {
  const M = modal;
  return `<div class="overlay" data-act="modalBg"><div class="modal" style="max-width:480px"><h2>🎲 Noter un jet</h2>
    <div class="ed">
      <label>Jet <select data-mbind="jet">${JETS.map(j => `<option ${M.jet === j ? 'selected' : ''}>${j}</option>`).join('')}</select></label>
      <label>Précision <input data-mbind="lib" type="text" value="${esc(M.lib || '')}" placeholder="ex. Masse, Discrétion…"></label>
      <label>Résultat <input data-mbind="res" type="number" value="${esc(M.res || '')}" placeholder="Total" inputmode="numeric"></label>
      <div class="radio">${[['', 'Normal'], ['20', '20 naturel'], ['1', '1 naturel']].map(([v, l]) => `<button class="btn sm ${String(M.nat || '') === v ? 'on' : ''}" data-act="actPick" data-arg="nat|${v}">${l}</button>`).join('')}</div>
      ${M.jet === 'Initiative' && campagne && typeof dansCombat === 'function' && dansCombat() ? '<div class="small muted">Ton initiative sera aussi mise à jour dans le combat.</div>' : ''}
    </div>
    <div class="sec row" style="justify-content:flex-end"><button class="btn" data-act="modalClose">Fermer</button><button class="btn pri" data-act="jetNote">Noter</button></div></div></div>`;
}
const renderModalFiche = renderModal;
renderModal = function () {
  if (modal && modal.type === 'act') return actModal();
  if (modal && modal.type === 'jet') return jetModal();
  return renderModalFiche();
};

/* Journal du combat : les dernières lignes de chaque participant, réunies. */
function journalCombat() {
  if (!campagne || typeof participants === 'undefined' || !participants.length) return '';
  const L = [];
  participants.forEach(p => ((p.stats || {}).feed || []).forEach(e => L.push({ t: e.t, m: e.m, n: (p.stats || {}).name || '?' })));
  L.sort((a, b) => b.t - a.t);
  if (!L.length) return '';
  return `<div class="feed">${L.slice(0, 14).map(e => `<div class="logline"><span class="lt">${new Date(e.t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span><span><b>${esc(e.n)}</b> · ${esc(e.m)}</span></div>`).join('')}</div>`;
}
