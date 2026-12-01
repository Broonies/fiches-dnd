/* Import JSON : reconnaît le format du fichier et le convertit en fiche de l'appli.
   Formats acceptés : sauvegarde de l'appli (plusieurs fiches), une fiche seule de l'appli,
   et la fiche Daelynn (« Copier la fiche » de l'ancienne fiche artefact). */
"use strict";
const DAELYNN_STATS = { str: 'FOR', dex: 'DEX', con: 'CON', int: 'INT', wis: 'SAG', cha: 'CHA' };
const DAELYNN_SKILLS = { acrobatics: 'Acrobaties', arcana: 'Arcanes', athletics: 'Athlétisme', stealth: 'Discrétion', animal: 'Dressage', animalhandling: 'Dressage',
  sleight: 'Escamotage', sleightofhand: 'Escamotage', history: 'Histoire', intimidation: 'Intimidation', insight: 'Intuition', investigation: 'Investigation',
  medicine: 'Médecine', nature: 'Nature', perception: 'Perception', persuasion: 'Persuasion', religion: 'Religion', performance: 'Représentation',
  survival: 'Survie', deception: 'Tromperie' };
const DAELYNN_CATS = { 'armes': 'armes', 'armure': 'armure', 'équipement': 'aventure', 'consommables': 'conso', 'objets magiques': 'tresor', 'divers': 'perso' };

/* Complète un sort importé avec le catalogue (temps, portée, durée, effet, C/R/M) quand il est connu. */
function sortDepuisCatalogue(s) {
  const c = catalogEntry(s.name) || (s.en ? CATALOG.find(x => x.en && x.en.toLowerCase() === String(s.en).toLowerCase()) : null);
  if (!c) return s;
  return Object.assign({ name: c.name, en: c.en, lvl: c.lvl, cast: c.cast, range: c.range, dur: c.dur, eff: c.eff, c: c.c, r: c.r, m: c.m },
    Object.fromEntries(Object.entries(s).filter(([k, v]) => v !== '' && v != null && !(k === 'eff' && !v))), { name: c.name });
}

function depuisDaelynn(d) {
  const lvl = Math.max(1, Math.min(20, +d.level || 1));
  const stats = Object.fromEntries(Object.entries(DAELYNN_STATS).map(([k, K]) => [K, +((d.abilities || {})[k]) || 10]));
  const o = blankChar({ name: d.name, species: d.species, cls: d.cls, subclass: d.subclass, background: d.background, level: lvl, stats });
  Object.assign(o, { xp: +d.xp || o.xp, alignment: d.alignment || '', size: d.size || '', speed: m2ft(d.speed || o.speed),
    inspiration: !!d.inspiration, exhaustion: +d.exhaustion || 0, conditions: Array.isArray(d.conditions) ? d.conditions.slice() : [], conc: d.conc || '' });
  o.saves = Object.fromEntries(SK.map(K => [K, !!(d.saveProf || {})[Object.keys(DAELYNN_STATS).find(k => DAELYNN_STATS[k] === K)]]));
  o.skills.forEach(s => { const k = Object.keys(d.skillProf || {}).find(k => DAELYNN_SKILLS[k.toLowerCase()] === s.name); const v = k ? +d.skillProf[k] : 0; s.prof = v >= 1; s.exp = v >= 2; });
  if (d.thaumaturge) { const k = ['Arcanes', 'Religion']; o.skills.forEach(s => { if (k.includes(s.name)) s.wis = true; }); o.choices.order = 'Thaumaturge'; }
  // PV : on garde le maximum de la fiche d'origine (l'écart va dans « Bonus PV max »).
  const sv = S; S = o; const calc = hpMax(); S = sv;
  if (d.hp && +d.hp.max) o.hp.misc = (+d.hp.max) - calc;
  o.hp.current = d.hp ? Math.max(0, +d.hp.cur || 0) : o.hp.current; o.hp.temp = d.hp ? +d.hp.temp || 0 : 0;
  o.hdSpent = +d.hdSpent || 0; o.death = Object.assign({ s: 0, f: 0 }, d.death || {});
  // CA : la fiche d'origine stocke un total ; on le reprend tel quel.
  if (+d.ac) o.armor = { name: 'CA reprise de la fiche importée', base: +d.ac, dex: false, maxDex: '', shieldOn: false, shield: 2, misc: 0 };
  o.slotsUsed = Object.assign({}, d.slotsUsed || {});
  (d.res || []).forEach(r => { if (r.id === 'cd') o.res.cd = +r.used || 0; });
  o.attacks = (d.attacks || []).map(a => {
    const sort = a.abil === 'spell' || !!a.save;
    const die = String(a.dmg || '').replace(/\{cd\}/g, '1').replace(/\+?(WIS|SAG|LVL)/g, '').trim();
    return { name: a.name, kind: sort ? 'spell' : 'weapon', stat: DAELYNN_STATS[a.abil] || 'FOR', die, prof: !sort, type: a.type || '', notes: [a.save ? 'JS ' + a.save : '', a.note || ''].filter(Boolean).join(' · ') };
  });
  o.spells = (d.spells || []).map(s => sortDepuisCatalogue({ name: String(s.name || '').toLowerCase(), en: s.en || '', lvl: +s.lvl || 0, cast: s.time || 'Action',
    range: m2ft(s.range || ''), dur: s.dur || '', eff: m2ft(s.desc || ''), c: !!s.c, r: !!s.r, m: !!s.m, prep: !!(s.prep || s.lvl === 0), always: !!s.always, src: s.src || '' }));
  o.traits = (d.features || []).map(f => ({ title: f.title + (f.src ? ' — ' + f.src : ''), desc: m2ft(f.body || '') }));
  (d.res || []).filter(r => r.id !== 'cd').forEach(r => o.traits.push({ title: r.name + ' (utilisations)', desc: (r.note || '') + (r.max ? ' · maximum : ' + r.max : '') }));
  o.profs = Object.assign(o.profs, d.profs || {});
  o.coins = Object.assign(o.coins, d.coins || {});
  o.equipment = (d.items || []).map(i => ({ name: i.name, qty: +i.qty || 1, cat: DAELYNN_CATS[String(i.cat || '').toLowerCase()] || autoCat(i.name), eq: !!i.eq, desc: i.note || '' }));
  o.attune = Array.isArray(d.attune) ? d.attune.slice(0, 3).concat(['', '', '']).slice(0, 3) : ['', '', ''];
  const n = d.notes || {};
  o.personality = { trait: n.personality || '', ideal: n.ideals || '', bond: n.bonds || '', flaw: n.flaws || '', backstory: n.backstory || '', appearance: n.appearance || '' };
  const note = (title, body) => body && String(body).trim() ? o.notes.push({ date: '', title, body: String(body).trim() }) : 0;
  (d.sessions || []).forEach(s => note(s.title || 'Séance', [s.date, s.text].filter(Boolean).join(' — ')));
  note('Quêtes', n.quests); note('Alliés', n.allies); note('Progression', n.prog); note('Séance', n.session);
  if (Array.isArray(d.npcs) && d.npcs.length) note('PNJ', d.npcs.map(p => `${p.name}${p.role ? ' (' + p.role + ')' : ''}${p.note ? ' : ' + p.note : ''}`).join('\n'));
  if (d.plan) note('Plan de combat', Object.entries({ 'Ouverture': d.plan.open, 'Allié à terre': d.plan.fall, 'Groupe d\'ennemis': d.plan.crowd, 'Défense': d.plan.def, 'Notes': d.plan.notes }).filter(([, v]) => v).map(([k, v]) => k + ' : ' + v).join('\n'));
  o.log = [{ t: Date.now(), m: 'Fiche importée depuis l\'ancienne fiche Daelynn.' }];
  return o;
}

/* Reconnaît le fichier et rend { chars: { id: { data, portrait } }, current, format } (null si inconnu). */
function lireImport(d) {
  if (!d || typeof d !== 'object') return null;
  if (d.app === 'fiches-dnd' && d.chars && typeof d.chars === 'object') return { chars: d.chars, current: d.current, format: 'sauvegarde de l\'appli' };
  if (d.stats && typeof d.stats === 'object') return { chars: { [newCharId()]: { data: d } }, format: 'fiche de l\'appli' };
  if (d.abilities && (d.skillProf || d.saveProf)) return { chars: { [newCharId()]: { data: depuisDaelynn(d) } }, format: 'fiche Daelynn' };
  return null;
}
/* Après la conversion : sorts reliés au catalogue pour toutes les fiches importées. */
function finirImport(data) {
  const o = migrate(clone(data));
  o.spells = (o.spells || []).map(s => (s.eff && s.cast && s.cast !== '—') ? s : sortDepuisCatalogue(s));
  return o;
}
