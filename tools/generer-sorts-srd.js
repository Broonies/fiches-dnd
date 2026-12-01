#!/usr/bin/env node
/*
  Génère js/sorts-srd.js à partir du SRD 5.2.1 en français (licence CC BY 4.0).

  1. Télécharger le PDF officiel :
       https://media.dndbeyond.com/compendium-images/srd/5.2/FR_SRD_CC_v5.2.1.pdf
     (lien publié sur https://www.dndbeyond.com/srd). Ne pas l'ajouter au dépôt.
  2. En extraire le texte (pdftotext est fourni avec Git pour Windows) :
       pdftotext -enc UTF-8 FR_SRD_CC_v5.2.1.pdf srd.txt
  3. Lancer, depuis la racine du projet :
       node tools/generer-sorts-srd.js chemin/vers/srd.txt

  Le script s'arrête sans rien écrire s'il ne retrouve pas exactement 339 sorts complets.
*/
'use strict';
const fs = require('fs');
const path = require('path');

const src = process.argv[2];
if (!src) { console.error('Usage : node tools/generer-sorts-srd.js srd.txt'); process.exit(1); }

// pdftotext marque chaque saut de page par un caractère \f en début de ligne : on le retire.
let L = fs.readFileSync(src, 'utf8').replace(/\f/g, '').split(/\r?\n/);
const start = L.findIndex(l => l === 'Description des sorts');
const end = L.findIndex((l, i) => i > start && l === 'Glossaire de règles');
if (start < 0 || end < 0) throw new Error('Chapitre « Description des sorts » introuvable.');
L = L.slice(start + 1, end).filter(l =>
  l.trim() !== '' &&
  !/^\d+ Document de Référence du Système 5\.2\.1$/.test(l) &&
  !/^Document de Référence du Système 5\.2\.1 \d+$/.test(l));

const HEAD = /^(Abjuration|Divination|Enchantement|Évocation|Illusion|Invocation|Nécromancie|Transmutation)(?: du (\d)(?:er|e) niveau| mineure?) \((.+)$/;
const KEYS = ['Temps d’incantation', 'Portée', 'Composantes', 'Durée'];
const heads = [];
L.forEach((l, i) => { if (HEAD.test(l)) heads.push(i); });

const spells = heads.map((i, k) => {
  const m = HEAD.exec(L[i]);
  let cls = m[3], j = i;
  while (!cls.includes(')')) { j++; cls += ' ' + L[j]; }
  cls = cls.replace(/\).*$/, '');
  let meta = ''; j++;
  while (j < L.length && !/Durée :/.test(meta)) { meta += (meta ? ' ' : '') + L[j]; j++; }
  while (/,\s*$/.test(meta)) { meta += ' ' + L[j]; j++; }
  const g = key => {
    const others = KEYS.filter(x => x !== key).join('|');
    const r = new RegExp(key + ' : (.*?)(?= (?:' + others + ') :|$)').exec(meta);
    return r ? r[1].trim() : '';
  };
  const stop = k + 1 < heads.length ? heads[k + 1] - 1 : L.length; // la ligne avant l'en-tête suivant est le nom du sort suivant
  return {
    name: L[i - 1].trim(), school: m[1], lvl: m[2] ? +m[2] : 0,
    classes: cls.split(',').map(s => s.trim()),
    cast: g('Temps d’incantation'), range: g('Portée'), comp: g('Composantes'), dur: g('Durée'),
    // Le PDF coupe parfois un paragraphe en fin de colonne : on recolle une ligne qui commence
    // par une minuscule à la précédente si celle-ci ne finit pas une phrase.
    text: L.slice(j, stop).reduce((acc, line) => {
      const prev = acc[acc.length - 1];
      if (prev !== undefined && !/[.!?:»…]$/.test(prev) && /^[a-zà-ÿ0-9(«]/.test(line)) acc[acc.length - 1] = prev + ' ' + line;
      else acc.push(line);
      return acc;
    }, []).join('\n').trim()
  };
});

const bad = spells.filter(s => !s.cast || !s.range || !s.comp || !s.dur || !s.text || s.name.length > 45);
if (spells.length !== 339 || bad.length) {
  console.error(`Extraction incorrecte : ${spells.length} sorts, ${bad.length} incomplets. Rien n'a été écrit.`);
  bad.slice(0, 10).forEach(s => console.error(' -', s.name));
  process.exit(1);
}

// Mise en forme pour l'appli : [niveau, nom, école, classes, incantation, portée, composantes, durée, texte]
const rows = spells.map(s => [s.lvl, s.name, s.school, s.classes.join(','), s.cast, s.range, s.comp, s.dur, s.text]);
const out = `/* Sorts du SRD 5.2.1 en français — fichier généré par tools/generer-sorts-srd.js, ne pas modifier à la main.
   Cette œuvre inclut du matériel issu du System Reference Document 5.2.1 (« SRD 5.2.1 ») de Wizards of the Coast LLC,
   disponible à l’adresse https://www.dndbeyond.com/srd. Le SRD 5.2.1 est régi par la Licence Creative Commons
   Attribution 4.0 International, disponible à l’adresse https://creativecommons.org/licenses/by/4.0/legalcode.
   [niveau, nom, école, classes, incantation, portée, composantes, durée, texte] */
"use strict";
const SRD_SPELLS = [
${rows.map(r => JSON.stringify(r)).join(',\n')}
];
`;
const dest = path.join(__dirname, '..', 'js', 'sorts-srd.js');
fs.writeFileSync(dest, out.replace(/\n/g, '\r\n'));
console.log(`${spells.length} sorts écrits dans js/sorts-srd.js (${Math.round(out.length / 1024)} Ko).`);
