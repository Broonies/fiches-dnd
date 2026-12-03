/* Panneau « Groupe » : vue concise de tous les personnages de la campagne, à jour en direct, hors combat aussi. */
"use strict";
let groupe = {}, groupeOk = false;   // id → { owner, resume }

/* Résumé d'une fiche, calculé avec les règles de l'appli (on prête la fiche à S le temps du calcul, sans attente). */
function resumeFiche(data) {
  const sv = S;
  try {
    S = migrate(clone(data));
    const st = combatStats();
    return { ...st, passive: passive(), dd: CL() && CL().cast ? spellDC() : null, vitesse: speedTxt(S.speed), species: S.species, sub: S.subclass };
  } catch (e) { return null; }
  finally { S = sv; }
}
async function groupeCharger() {
  if (!campagne) return;
  const sb = await sbReady();
  const { data, error } = await sb.from('characters').select('id, owner, data').eq('campaign_id', campagne.id);
  if (error) return;
  groupe = {};
  (data || []).forEach(r => { const res = resumeFiche(r.data || {}); if (res) groupe[r.id] = { owner: r.owner, resume: res }; });
  groupeOk = true;
  if (ecran === 'groupe') combatRender();
}
async function groupeInit() {
  if (!campagne || groupeInit.fait) return; groupeInit.fait = true;
  try {
    const sb = await sbReady();
    await groupeCharger();
    sb.channel('groupe-' + campagne.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'characters', filter: 'campaign_id=eq.' + campagne.id }, p => {
        if (p.eventType === 'DELETE') { delete groupe[(p.old || {}).id]; }
        else if (p.new && p.new.data) { const res = resumeFiche(p.new.data); if (res) groupe[p.new.id] = { owner: p.new.owner, resume: res }; }
        if (ecran === 'groupe') combatRender();
      })
      .subscribe();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ecran === 'groupe') groupeCharger(); });
  } catch (e) { groupeInit.fait = false; }
}

function carteMembre(id, g) {
  const s = g.resume, mine = g.owner === sbUid, r = roster.find(x => x.id === id) || {};
  const max = Math.max(1, +s.max || 1), pct = Math.max(0, Math.min(100, (+s.hp || 0) / max * 100));
  const enCombat = typeof participants !== 'undefined' && participants.some(p => p.character_id === id);
  const chips = [s.hp <= 0 ? (s.death ? `À terre · ${s.death.s} ✓ / ${s.death.f} ✗` : 'À terre') : '', s.conc ? 'Concentration : ' + s.conc : '',
    s.shape ? 'Forme : ' + s.shape : '', s.exh ? 'Épuisement ' + s.exh : '', ...(s.cond || []),
    (s.res || []).length ? 'Rés. ' + s.res.join(', ').toLowerCase() : '', (s.imm || []).length ? 'Imm. ' + s.imm.join(', ').toLowerCase() : ''].filter(Boolean);
  return `<div class="membre ${mine ? 'moi' : ''} ${s.hp <= 0 ? 'ko' : ''}" data-cid="${esc(id)}">
    <div class="mtete"><div><b>${esc(s.name || '?')}</b>${enCombat ? ' <span class="tag src">en combat</span>' : ''}<div class="small muted">${esc([s.species, s.cls, s.sub].filter(Boolean).join(' · '))} · niv ${s.level || '?'} · ${esc(r.pseudo || (mine ? campagne.pseudo : '?'))}</div></div>
      <button class="btn sm" data-act="${id === curId ? 'groupeFermer' : 'persoJouer'}" data-arg="${esc(id)}">${id === curId ? 'Ma fiche' : mine ? 'Jouer' : 'Voir'}</button></div>
    <div class="pv"><div class="bar"><i class="${pct < 34 ? 'low' : ''}" style="width:${pct}%"></i></div><span>${+s.hp || 0} / ${max} PV${s.temp ? ` · +${s.temp} temp.` : ''}</span></div>
    <div class="mstats"><span><small>CA</small><b>${s.ac ?? '?'}</b></span><span><small>Perception passive</small><b>${s.passive ?? '?'}</b></span>${s.dd ? `<span><small>DD des sorts</small><b>${s.dd}</b></span>` : ''}<span><small>Vitesse</small><b>${esc(String(s.vitesse || '?').split(',')[0])}</b></span></div>
    ${chips.length ? `<div class="etats">${chips.map(c => `<span class="chip">${esc(c)}</span>`).join('')}</div>` : ''}
  </div>`;
}
function ecranGroupe() {
  const ids = Object.keys(groupe).sort((a, b) => (groupe[b].owner === sbUid) - (groupe[a].owner === sbUid) || String(groupe[a].resume.name).localeCompare(String(groupe[b].resume.name)));
  return `<main style="max-width:980px;margin:0 auto;padding:16px">
    <div class="row" style="justify-content:space-between;align-items:center"><h1 style="font-family:Cinzel,serif;margin:8px 0">Groupe</h1><button class="btn" data-act="groupeFermer">Retour à la fiche</button></div>
    <div class="small muted" style="margin-bottom:12px">${esc(campagne.name)} · ${ids.length} personnage${ids.length > 1 ? 's' : ''} · mis à jour en direct</div>
    ${!groupeOk ? '<div class="muted">Chargement…</div>' : ids.length ? `<div class="membres">${ids.map(id => carteMembre(id, groupe[id])).join('')}</div>` : '<div class="muted">Aucun personnage dans cette campagne.</div>'}
  </main>`;
}

Object.assign(A, {
  groupeOuvrir() { ecran = 'groupe'; groupeInit(); groupeCharger(); render(); window.scrollTo({ top: 0 }); },
  groupeFermer() { ecran = 'fiche'; render(); }
});
['groupeOuvrir', 'groupeFermer'].forEach(k => NOUNDO.add(k));
/* Ouvrir une fiche depuis le panneau ramène sur la fiche. */
const persoJouerAvantGroupe = A.persoJouer;
A.persoJouer = async function (id) { ecran = 'fiche'; return persoJouerAvantGroupe.call(this, id); };
