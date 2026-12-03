/* Animations par type d'effet : une animation par effet (feu, froid, foudre…), jouée quand on lance un sort
   ou qu'on note dégâts / soin / boost / environnement ; les alliés voient un halo sur la ligne du personnage. */
"use strict";
/* type → [libellé, couleur principale, couleur secondaire, forme] */
const EFFETS = {
  feu: ['Feu', '#ff7a1a', '#ffd23f', 'burst'], froid: ['Froid', '#8fd8ff', '#e8f8ff', 'shards'], foudre: ['Foudre', '#c9b8ff', '#fffbe0', 'bolt'],
  tonnerre: ['Tonnerre', '#9fb4ff', '#ffffff', 'wave'], acide: ['Acide', '#9be22e', '#e6ff7a', 'drip'], poison: ['Poison', '#6fcf4a', '#c5ff9c', 'mist'],
  necro: ['Nécrotique', '#7a3db8', '#1c0b2b', 'drain'], radiant: ['Radiant', '#ffe27a', '#fffbe8', 'rays'], psychique: ['Psychique', '#ff6ad5', '#ffd1f1', 'wave'],
  force: ['Force', '#5ab0ff', '#d4ecff', 'burst'], physique: ['Coup', '#e8e8e8', '#b8b8b8', 'slash'], soin: ['Soin', '#6ee7a0', '#e9fff2', 'rise'],
  boost: ['Boost', '#ffd166', '#fff3c4', 'shield'], controle: ['Contrôle', '#b07cff', '#e5d6ff', 'spiral'], env: ['Environnement', '#9aa7b8', '#dfe6ee', 'mist'],
  arcane: ['Magie', '#7fc8ff', '#e3f3ff', 'spiral']
};
const TYPE_DEGAT = { feu: 'feu', froid: 'froid', foudre: 'foudre', tonnerre: 'tonnerre', acide: 'acide', poison: 'poison', nécrotique: 'necro', radiant: 'radiant',
  psychique: 'psychique', force: 'force', contondant: 'physique', perforant: 'physique', tranchant: 'physique' };
const animOn = () => { try { return localStorage.getItem('animations') !== 'off' && !matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return true; } };

/* Devine le type d'effet d'un texte (effet d'un sort, message du journal). */
function typeDeTexte(t) {
  t = String(t || '').toLowerCase();
  if (/(récupère|regagne|rend|soign|soin)\b.*\bpv|\bpoints de vie\b.*(récup|regagn)|💚/.test(t)) return 'soin';
  // Bonus de CA ou de PV max sans dés de dégâts : c'est un boost (Bouclier, Aide…).
  if (/\+\s?\d+ (à|a) la ca|bonus de \+?\d+ (à|a) la ca|(maximum de points de vie|pv max)[^.]{0,60}(augment|\+\s?\d)|augment[^.]{0,30}(maximum de points de vie|pv max)/.test(t) && !/\d+d\d+[^.]{0,40}dégât/.test(t)) return 'boost';
  // Un type de dégâts ne compte que s'il suit des dés ou le mot « dégâts » dans la même phrase.
  let best = null;
  for (const [k, v] of [['feu', 'feu'], ['froid', 'froid'], ['foudre', 'foudre'], ['tonnerre', 'tonnerre'], ['acide', 'acide'], ['poison', 'poison'],
    ['nécrotique', 'necro'], ['radiant', 'radiant'], ['psychique', 'psychique'], ['force', 'force'], ['tranchant', 'physique'], ['perforant', 'physique'], ['contondant', 'physique']]) {
    const m = new RegExp('(\\d+d\\d+|dégâts?|💥)[^.]{0,40}?\\b(de |d\')?' + k).exec(t);
    if (m && (!best || m.index < best.i)) best = { i: m.index, v };
  }
  if (best) return best.v;
  if (/charmé|effrayé|paralysé|entravé|neutralisé|étourdi|endormi|immobilis|à terre|aveuglé/.test(t)) return 'controle';
  if (/\+\s?\d+ (à la )?ca|à la ca|\+1d4|ajoute(nt)? 1d4|bonus|protég|résistance|avantage|pv temporaires|🛡|✨/.test(t)) return 'boost';
  if (/🌫|brume|obscurité|terrain|ténèbres|brouillard/.test(t)) return 'env';
  return 'arcane';
}
function typeDeSort(s) {
  const c = catalogEntry(s.name) || {};
  return typeDeTexte([s.eff, c.eff, (c.txt || '').slice(0, 600)].join(' '));
}

/* Animation plein écran sur son propre appareil. */
function animer(type, titre) {
  if (!animOn()) return;
  const e = EFFETS[type] || EFFETS.arcane;
  const d = document.createElement('div');
  d.className = `fx fx-${e[3]}`; d.style.setProperty('--c1', e[1]); d.style.setProperty('--c2', e[2]);
  d.setAttribute('aria-hidden', 'true');
  let parts = '';
  for (let i = 0; i < 14; i++) parts += `<i style="--a:${Math.round(i * 360 / 14 + Math.random() * 12)}deg;--d:${(0.15 + Math.random() * 0.35).toFixed(2)}s;--x:${Math.round(Math.random() * 100)}%"></i>`;
  d.innerHTML = `<div class="fx-coeur"></div>${parts}<div class="fx-titre">${esc(titre || e[0])}</div>`;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1500);
}
/* Halo sur la ligne d'un allié dans la carte Groupe / l'écran du combat. */
function halo(cid, type) {
  if (!animOn()) return;
  const e = EFFETS[type] || EFFETS.arcane;
  setTimeout(() => document.querySelectorAll(`[data-cid="${cid}"]`).forEach(el => {
    el.style.setProperty('--c1', e[1]); el.classList.remove('fx-halo'); void el.offsetWidth; el.classList.add('fx-halo');
    setTimeout(() => el.classList.remove('fx-halo'), 1600);
  }), 60);
}

/* ---------- Déclencheurs ---------- */
const lancerSans = A.cast, lancerAvec = A.castAt;
A.cast = function (a) { const s = S.spells[+a]; const r = lancerSans.call(this, a); if (s && (+s.lvl || 0) === 0) animer(typeDeSort(s), s.name); return r; };
A.castAt = function (a) { const s = modal && S.spells[modal.idx]; const r = lancerAvec.call(this, a); if (s) animer(typeDeSort(s), s.name); return r; };
const avantDegats = A.actDegats, avantSoin = A.actSoin, avantBoost = A.actBoost, avantEnv = A.actEnv;
A.actDegats = function () { const M = modal || {}; const r = avantDegats.call(this); if (!modal) animer(TYPE_DEGAT[String(M.dtype || '').toLowerCase()] || 'physique', `${M.n || ''} ${String(M.dtype || 'dégâts').toLowerCase()}`.trim()); return r; };
A.actSoin = function () { const M = modal || {}; const r = avantSoin.call(this); if (!modal) animer(M.soinMode === 'temp' ? 'boost' : 'soin', M.soinMode === 'temp' ? `+${M.n} PV temp.` : `+${M.n} PV`); return r; };
A.actBoost = function () { const M = modal || {}; const r = avantBoost.call(this); if (!modal) animer('boost', M.boost || 'Boost'); return r; };
A.actEnv = function () { const M = modal || {}; const r = avantEnv.call(this); if (!modal) animer('env', M.env || 'Environnement'); return r; };
A.animToggle = function () { try { localStorage.setItem('animations', animOn() ? 'off' : 'on'); } catch (e) {} render(); if (animOn()) animer('arcane', 'Animations activées'); };
NOUNDO.add('animToggle');

/* Alliés : un nouvel élément dans leur journal de combat fait briller leur ligne. */
const vusFeed = {};
function animerAllies() {
  if (typeof participants === 'undefined') return;
  participants.forEach(p => {
    const f = ((p.stats || {}).feed || []), der = f[f.length - 1]; if (!der) return;
    const avant = vusFeed[p.character_id]; vusFeed[p.character_id] = der.t;
    if (avant === undefined || der.t <= avant || p.character_id === curId) return;
    const sort = /^(.+?) lancé/.exec(der.m);
    halo(p.character_id, sort && catalogEntry(sort[1]) ? typeDeSort({ name: sort[1] }) : typeDeTexte(der.m));
  });
}
const rendreCombatAvant = combatRender;
combatRender = function () { rendreCombatAvant(); animerAllies(); };
