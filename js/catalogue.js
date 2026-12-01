/* Catalogue de sorts commun : fusionne la liste de Druide d'Antoine (sorts-druide.js), les sorts du SRD 5.2.1 (sorts-srd.js)
   et les sorts du Manuel des joueurs absents du SRD (sorts-phb.js). */
"use strict";
/* Chaque entrée de CATALOG reçoit :
   - cls : les classes qui ont accès au sort ;
   - txt : le texte complet du SRD, quand le sort y figure.
   Les fiches et résumés d'Antoine restent prioritaires ; les sorts absents de sa liste sont ajoutés depuis le SRD. */
const spellKey = n => String(n||'').toLowerCase().replace(/[’']/g,"'").trim();
const SRD_ATTRIBUTION = 'Cette œuvre inclut du matériel issu du System Reference Document 5.2.1 (« SRD 5.2.1 ») de Wizards of the Coast LLC, disponible à l’adresse https://www.dndbeyond.com/srd. Le SRD 5.2.1 est régi par la Licence Creative Commons Attribution 4.0 International, disponible à l’adresse https://creativecommons.org/licenses/by/4.0/legalcode.';
{
  const cap = s => s ? s.charAt(0).toUpperCase()+s.slice(1) : s;
  const summary = txt => {
    const p = String(txt).split('\n')[0];
    if (p.length <= 220) return p;
    const cut = p.slice(0, 220), dot = cut.lastIndexOf('. ');
    return dot > 80 ? cut.slice(0, dot+1) : cut.slice(0, cut.lastIndexOf(' ')) + '…';
  };
  const byKey = new Map(CATALOG.map(c => [spellKey(c.name), c]));
  CATALOG.forEach(c => { c.cls = ['Druide']; c.txt = ''; });
  SRD_SPELLS.forEach(([lvl, name, sc, cls, cast, range, comp, dur, txt]) => {
    const classes = cls.split(',');
    const known = byKey.get(spellKey(name));
    if (known) {
      known.cls = [...new Set(classes.concat('Druide'))];
      known.txt = txt;
      return;
    }
    const conc = /^Concentration/i.test(dur);
    CATALOG.push({
      lvl, name: (name.charAt(0).toLowerCase()+name.slice(1)).replace(/’/g,"'"), en: '', sc,
      c: conc, r: /rituel/i.test(cast), m: /\d\s*po\b/.test(comp),
      cast: cap(cast.replace(/ ou rituel/i,'').replace(/^action Bonus/,'action bonus')),
      range: cap(range), dur: cap(conc ? dur.replace(/^Concentration,\s*jusqu’à\s*/i,'') : dur),
      eff: summary(txt), txt, cls: classes
    });
  });
  /* Manuel des joueurs hors SRD : classes des sorts déjà connus, puis les autres (nom français non officiel, résumé maison). */
  for (const en in PHB_CLASSES) { const c = CATALOG.find(x => x.en === en); if (c) c.cls = PHB_CLASSES[en].split(','); }
  PHB_SPELLS.forEach(([lvl, name, en, sc, sp, cast, range, dur, eff, cls]) => CATALOG.push({
    lvl, name, en, sc, c: sp.includes('C'), r: sp.includes('R'), m: sp.includes('M'), cast, range, dur,
    eff: eff + ' (Résumé — détails dans le Manuel des joueurs.)', txt: '', cls: cls.split(','), phb: true
  }));
  CATALOG.sort((a, b) => a.lvl - b.lvl || a.name.localeCompare(b.name, 'fr'));
}
/* Sorts du catalogue accessibles à une classe (toutes classes si elle est inconnue). */
const classSpells = k => CATALOG.filter(c => !k || c.cls.includes(k));
const catalogEntry = name => { const k = spellKey(name); return CATALOG.find(c => spellKey(c.name) === k) || null; };
