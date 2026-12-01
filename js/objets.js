/* Objets maison : modificateurs appliqués à la fiche tant que l'objet est équipé (★) et, s'il le demande, harmonisé. */
"use strict";
/* [type, libellé, clé attendue ('' = aucune, 'stat', 'skill', 'dmg', 'txt'), valeur numérique ?] */
const MOD_TYPES = [
  ['ca', 'CA', '', true], ['stat', 'Caractéristique (bonus)', 'stat', true], ['statSet', 'Caractéristique fixée à', 'stat', true],
  ['saveAll', 'Tous les jets de sauvegarde', '', true], ['save', 'Un jet de sauvegarde', 'stat', true], ['skill', 'Compétence', 'skill', true],
  ['atk', 'Attaques avec une arme', '', true], ['dmg', 'Dégâts avec une arme', '', true], ['spellAtk', 'Attaques de sort', '', true],
  ['spellDC', 'DD des sorts', '', true], ['init', 'Initiative', '', true], ['speed', 'Vitesse (ft)', '', true], ['hpMax', 'PV max', '', true],
  ['res', 'Résistance', 'dmg', false], ['imm', 'Immunité', 'dmg', false], ['adv', 'Avantage à…', 'txt', false], ['note', 'Autre effet', 'txt', false]
];
const MOD_DMG = ['Acide', 'Contondant', 'Feu', 'Force', 'Foudre', 'Froid', 'Nécrotique', 'Perforant', 'Poison', 'Psychique', 'Radiant', 'Tonnerre', 'Tranchant'];
const RECHARGES = [['', 'Pas de charges'], ['aube', 'À l\'aube (repos long)'], ['long', 'Repos long'], ['court', 'Repos court ou long'], ['jamais', 'Ne se recharge pas']];

const harmonise = e => (S.attune || []).some(a => a && String(a).trim().toLowerCase() === String(e.name).trim().toLowerCase());
const objetActif = e => !!(e && e.eq && Array.isArray(e.mods) && e.mods.length && (!e.attune || harmonise(e)));
const objetsActifs = () => (S.equipment || []).filter(objetActif);
function modB(t, k) { let s = 0; for (const e of objetsActifs()) for (const x of e.mods) if (x.t === t && (k == null || x.k === k)) s += (+x.v || 0); return s; }
function modSet(k) { let best = null; for (const e of objetsActifs()) for (const x of e.mods) if (x.t === 'statSet' && x.k === k) best = Math.max(best ?? 0, +x.v || 0); return best; }
function modSources(t, k) { const L = []; for (const e of objetsActifs()) for (const x of e.mods) if (x.t === t && (k == null || x.k === k)) L.push(e.name); return [...new Set(L)]; }
function modTextes(t) { const L = []; for (const e of objetsActifs()) for (const x of e.mods) if (x.t === t && x.k) L.push(x.k); return [...new Set(L)]; }

/* Valeur de caractéristique avec les objets (un « fixé à » ne baisse jamais la valeur). */
function statEff(k) { const b = (+S.stats[k] || 0) + modB('stat', k), s = modSet(k); return s != null ? Math.max(b, s) : b; }
function statAff(k) {
  const v = statEff(k), raw = +S.stats[k] || 0;
  if (v === raw) return String(raw);
  return `<span title="${esc(raw + ' sans objet · ' + [...modSources('stat', k), ...modSources('statSet', k)].join(', '))}" style="text-decoration:underline dotted">${v}</span>`;
}
const initVal = () => m('DEX') + (+S.initMisc || 0) + modB('init') - exP();

/* Charges : remises à zéro par les repos. */
function rechargerObjets(type) {
  const L = [];
  (S.equipment || []).forEach(e => {
    const c = e.charges; if (!c || !(+c.max > 0) || !(+c.used > 0)) return;
    if (type === 'long' ? ['aube', 'long', 'court'].includes(c.reset) : c.reset === 'court') { c.used = 0; L.push(e.name); }
  });
  return L;
}
