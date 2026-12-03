/* Instance de combat partagée par la campagne : rejoindre, rounds synchronisés, stats des alliés. */
"use strict";
let combat = null, participants = [], combatPubT = null;

/* Résumé publié pour les alliés (calculé ici, avec les règles de la fiche du joueur). */
function combatStats() {
  const sd = typeof shapeData === 'function' ? shapeData() : null;
  return {
    name: S.name, cls: S.cls, level: S.level, pseudo: campagne ? campagne.pseudo : '',
    hp: +S.hp.current || 0, max: hpMax(), temp: +S.hp.temp || 0, ac: ac(),
    cond: (S.conditions || []).slice(0, 12), conc: S.conc || '', shape: S.shape || '',
    shapeHp: sd && sd.hp != null ? sd.hp : null, exh: +S.exhaustion || 0,
    death: S.hp.current <= 0 ? { s: +S.death.s || 0, f: +S.death.f || 0 } : null,
    res: modTextes('res'), imm: modTextes('imm'),
    feed: (S.log || []).filter(e => e.t >= (+S.combat.since || 0)).slice(-8).map(e => ({ t: e.t, m: String(e.m).slice(0, 160) }))
  };
}
const dansCombat = () => !!(combat && curId && participants.some(p => p.character_id === curId && p.user_id === sbUid));
const peutJouer = () => { const r = roster.find(x => x.id === curId); return !!(campagne && curId && !readOnly && r && (!r.owner || r.owner === sbUid)); };

async function combatReload() {
  if (!campagne) return;
  const sb = await sbReady();
  const { data } = await sb.from('combats').select('*').eq('campaign_id', campagne.id).eq('active', true).maybeSingle();
  combat = data || null;
  if (combat) {
    const r = await sb.from('combat_participants').select('*').eq('combat_id', combat.id);
    participants = r.data || [];
  } else participants = [];
  combatSync();
}
/* Aligne la fiche ouverte sur l'instance : entrée en combat, rounds, fin du combat. */
function combatSync() {
  if (!campagne || !curId || readOnly) return combatRender();
  const inst = S.combat.inst;
  if (inst && (!combat || combat.id !== inst || !dansCombat())) {
    S.combat.inst = null; combatOrig.end();
  } else if (dansCombat()) {
    if (!S.combat.on || S.combat.inst !== combat.id) {
      S.combat.on = true; S.combat.round = combat.round; S.combat.inst = combat.id; S.combat.since = Date.now(); S.turn = { a: false, b: false, r: false };
      commit(`⚔️ Combat ! Round ${combat.round}. Note ton initiative.`);
      combatFlash(); tab = 'combat'; if (location.hash !== '#combat') location.hash = 'combat';
    }
    let n = 0;
    while (S.combat.round < combat.round && n++ < 50) combatOrig.next();
  }
  combatRender();
}
function combatRender() { if (isTyping()) pendingRender = true; else render(); }

function combatPublishSoon() {
  if (!dansCombat() || readOnly) return;
  clearTimeout(combatPubT);
  combatPubT = setTimeout(async () => {
    if (!dansCombat()) return;
    const sb = await sbReady();
    await sb.from('combat_participants').update({ stats: combatStats() }).eq('combat_id', combat.id).eq('character_id', curId);
  }, 500);
}
function combatFlash() {
  const d = document.createElement('div'); d.className = 'combat-flash'; d.textContent = '⚔ Combat !';
  document.body.appendChild(d); setTimeout(() => d.remove(), 1600);
}

/* Actions d'origine (fiche seule), réutilisées hors campagne et pour appliquer les rounds reçus. */
const combatOrig = { start: A.combatStart, next: A.nextRound, end: A.combatEnd };
async function combatRejoindre() {
  if (!peutJouer()) return toast('Ouvre un de tes personnages pour rejoindre le combat.');
  const sb = await sbReady();
  if (!combat) {
    const { data, error } = await sb.rpc('start_combat', { p_campaign: campagne.id });
    if (error) return toast('Combat impossible : ' + sbErr(error));
    combat = data;
  }
  const { error } = await sb.from('combat_participants').upsert({ combat_id: combat.id, character_id: curId, stats: combatStats() });
  if (error) return toast('Impossible de rejoindre : ' + sbErr(error));
  await combatReload();
}
Object.assign(A, {
  combatStart() { if (!campagne) return combatOrig.start(); combatRejoindre(); },
  combatJoin() { combatRejoindre(); },
  async nextRound() {
    if (!campagne || !dansCombat()) return combatOrig.next();
    const sb = await sbReady();
    const { data, error } = await sb.rpc('next_round', { p_combat: combat.id, p_from: combat.round });
    if (error) return toast('Round suivant impossible : ' + sbErr(error));
    combat = data; combatSync();
  },
  async combatEnd() {
    if (!campagne || !dansCombat()) return combatOrig.end();
    if (confirmKey !== 'combatEnd') { confirmKey = 'combatEnd'; toast('Clique encore pour terminer le combat pour tout le groupe.'); return; }
    confirmKey = null;
    const sb = await sbReady();
    const { error } = await sb.rpc('end_combat', { p_combat: combat.id });
    if (error) return toast('Fin du combat impossible : ' + sbErr(error));
    await combatReload();
  },
  async combatLeave() {
    if (!dansCombat()) return;
    const sb = await sbReady();
    await sb.from('combat_participants').delete().eq('combat_id', combat.id).eq('character_id', curId);
    await combatReload();
  },
  combatView() { ecran = 'instance'; render(); window.scrollTo({ top: 0 }); },
  combatBack() { ecran = 'fiche'; render(); }
});
['combatJoin', 'combatView', 'combatBack', 'combatLeave'].forEach(k => NOUNDO.add(k));

/* Chaque enregistrement de la fiche met à jour son résumé dans l'instance. */
const saveFiche = save;
save = function () { saveFiche(); if (campagne) combatPublishSoon(); };

/* Initiative saisie par le joueur. */
document.getElementById('app').addEventListener('change', async e => {
  if (!e.target || e.target.dataset.combat !== 'init' || !dansCombat()) return;
  const v = parseInt(e.target.value, 10);
  const sb = await sbReady();
  await sb.from('combat_participants').update({ initiative: isNaN(v) ? null : Math.max(-10, Math.min(99, v)) }).eq('combat_id', combat.id).eq('character_id', curId);
}, true);

/* ---------- Affichage ---------- */
function participantRow(p, big) {
  const s = p.stats || {}, mine = p.character_id === curId && p.user_id === sbUid;
  const max = Math.max(1, +s.max || 1), pct = Math.max(0, Math.min(100, (+s.hp || 0) / max * 100));
  const etat = s.hp <= 0 ? (s.death ? `À terre · ${s.death.s} ✓ / ${s.death.f} ✗` : 'À terre') : '';
  return `<div class="allie ${mine ? 'moi' : ''} ${s.hp <= 0 ? 'ko' : ''}" data-cid="${esc(p.character_id)}">
    <div class="ini">${mine ? `<input type="number" data-combat="init" value="${p.initiative ?? ''}" placeholder="Init." aria-label="Mon initiative">` : `<b>${p.initiative ?? '–'}</b>`}</div>
    <div class="qui"><b>${esc(s.name || '?')}</b><span>${esc([s.cls, s.level ? 'niv ' + s.level : '', s.pseudo].filter(Boolean).join(' · '))}</span></div>
    <div class="pv"><div class="bar"><i class="${pct < 34 ? 'low' : ''}" style="width:${pct}%"></i></div><span>${+s.hp || 0} / ${max}${s.temp ? ` <em>+${s.temp}</em>` : ''} PV</span></div>
    <div class="ca"><small>CA</small><b>${s.ac ?? '?'}</b></div>
    <div class="etats">${[etat, s.shape ? '🐾 ' + s.shape : '', s.conc ? '◈ ' + s.conc : '', s.exh ? 'Épuisement ' + s.exh : '', (s.res || []).length ? 'Rés. ' + s.res.join(', ').toLowerCase() : '', (s.imm || []).length ? 'Imm. ' + s.imm.join(', ').toLowerCase() : ''].concat(s.cond || []).filter(Boolean).map(x => `<span class="chip">${esc(x)}</span>`).join('') || (big ? '<span class="muted small">Aucun état</span>' : '')}</div>
  </div>`;
}
const triInit = () => participants.slice().sort((a, b) => (b.initiative ?? -99) - (a.initiative ?? -99) || String((a.stats || {}).name).localeCompare(String((b.stats || {}).name)));

function combatBanner() {
  if (!campagne || !combat || ecran !== 'fiche') return '';
  const dedans = dansCombat();
  return `<div class="combat-banner"><span>⚔ Combat en cours · Round ${combat.round} · ${participants.length} participant${participants.length > 1 ? 's' : ''}</span>
    <span class="row" style="gap:6px">${!dedans && peutJouer() ? `<button class="btn sm pri" data-act="combatJoin">Rejoindre avec ${esc(S.name)}</button>` : ''}<button class="btn sm" data-act="combatView">Voir le groupe</button></span></div>`;
}
function groupeCard() {
  if (!campagne || !dansCombat()) return '';
  return `<div class="card"><h3>Groupe <span class="r small muted">Round ${combat.round}</span></h3>
    <div class="allies">${triInit().map(p => participantRow(p, false)).join('')}</div>${journalCombat()}
    <div class="row" style="margin-top:8px;justify-content:flex-end"><button class="btn sm" data-act="combatLeave">Quitter le combat</button></div></div>`;
}
function ecranInstance() {
  const liste = combat ? triInit().map(p => participantRow(p, true)).join('') || '<div class="muted">Personne n\'a encore rejoint.</div>' : '<div class="muted">Aucun combat en cours.</div>';
  return `<main style="max-width:760px;margin:0 auto;padding:16px">
    <div class="row" style="justify-content:space-between;align-items:center"><h1 style="font-family:Cinzel,serif;margin:8px 0">⚔ ${combat ? 'Round ' + combat.round : 'Combat'}</h1><button class="btn" data-act="combatBack">Retour à la fiche</button></div>
    <div class="small muted" style="margin-bottom:10px">${esc(campagne ? campagne.name : '')} · alliés seulement, classés par initiative. Chacun met à jour sa propre fiche.</div>
    <div class="card"><div class="allies big">${liste}</div>${combat ? journalCombat() : ''}</div>
    ${combat ? `<div class="row" style="justify-content:flex-end;gap:6px">${dansCombat() ? '' : (peutJouer() ? `<button class="btn pri" data-act="combatJoin">Rejoindre avec ${esc(S.name)}</button>` : '')}<button class="btn" data-act="nextRound" ${dansCombat() ? '' : 'disabled title="Rejoins le combat pour faire avancer les rounds"'}>Round suivant</button><button class="btn danger" data-act="combatEnd" ${dansCombat() ? '' : 'disabled'}>${confirmKey === 'combatEnd' ? 'Confirmer la fin ?' : 'Fin du combat'}</button></div>` : ''}
  </main>`;
}

/* Démarrage : écoute les combats et les participants de la campagne. */
async function combatInit() {
  if (!campagne || combatInit.fait) return; combatInit.fait = true;
  try {
    const sb = await sbReady();
    await combatReload();
    sb.channel('combat-' + campagne.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'combats', filter: 'campaign_id=eq.' + campagne.id }, () => combatReload())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'combat_participants' }, p => {
        const cid = (p.new && p.new.combat_id) || (p.old && p.old.combat_id);
        if (combat && cid === combat.id) combatReload();
      })
      .subscribe();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') combatReload(); });
  } catch (e) { combatInit.fait = false; }
}
