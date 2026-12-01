/* Sorts du Manuel des joueurs 2024 absents du SRD 5.2.1.
   Seules les caractéristiques de jeu (niveau, école, classes, incantation, portée, durée) sont reprises.
   Les noms français ne sont PAS les noms officiels : à corriger d'après le Manuel des joueurs en VF.
   Les résumés sont rédigés pour cette appli ; le texte complet est dans le Manuel des joueurs.
   PHB_SPELLS : [niveau, nom, nom VO, école, spécial (C/R/M), incantation, portée, durée, résumé, classes]
   PHB_CLASSES : classes des sorts du Manuel déjà présents dans la liste de Druide (par nom VO). */
"use strict";
const PHB_SPELLS = [
[0,"amis","Friends","Enchantement","C","Action","10 ft","1 minute","Une créature à portée : JS SAG ou Charmée. Réussite automatique si ce n'est pas un humanoïde, si tu la combats ou si tu lui as lancé ce sort dans les 24 h. Le sort cesse si elle subit des dégâts ou si tu attaques, infliges des dégâts ou imposes un JS ; elle sait ensuite qu'elle a été charmée.","Barde,Ensorceleur,Occultiste,Magicien"],
[0,"éclat mental","Mind Sliver","Enchantement","","Action","60 ft","1 round","JS INT ou 1d6 dégâts psychiques et −1d4 à son prochain JS avant la fin de ton prochain tour. Dégâts : 2d6 (niv 5), 3d6 (niv 11), 4d6 (niv 17).","Ensorceleur,Occultiste,Magicien"],
[0,"glas","Toll the Dead","Nécromancie","","Action","60 ft","Instantanée","JS SAG ou 1d8 dégâts nécrotiques (1d12 si la cible n'a plus tous ses PV). Un dé de plus aux niveaux 5, 11 et 17.","Clerc,Occultiste,Magicien"],
[0,"mot de radiance","Word of Radiance","Évocation","","Action","Personnelle","Instantanée","Les créatures de ton choix à 5 ft de toi : JS CON ou 1d6 dégâts radiants. 2d6 (niv 5), 3d6 (niv 11), 4d6 (niv 17).","Clerc"],
[0,"protection contre les armes","Blade Ward","Abjuration","C","Action","Personnelle","1 minute","Toute créature qui fait un jet d'attaque contre toi retire 1d4 à son jet.","Barde,Ensorceleur,Occultiste,Magicien"],
[1,"armure d'Agathys","Armor of Agathys","Abjuration","","Action bonus","Personnelle","1 heure","5 PV temporaires ; qui te touche au corps à corps subit 5 dégâts de froid. Se termine quand les PV temporaires sont épuisés. +5 et +5 par niveau d'emplacement au-delà du 1er.","Occultiste"],
[1,"bras d'Hadar","Arms of Hadar","Invocation","","Action","Personnelle","Instantanée","Créatures à 10 ft de toi : JS FOR ou 2d6 nécrotiques et pas de Réaction jusqu'à leur prochain tour (moitié des dégâts si réussi). +1d6 par niveau au-delà du 1er.","Occultiste"],
[1,"châtiment courroucé","Wrathful Smite","Nécromancie","","Action bonus, juste après avoir touché","Personnelle","1 minute","+1d6 nécrotiques ; JS SAG ou Effrayée, nouveau JS à la fin de chacun de ses tours. +1d6 par niveau au-delà du 1er.","Paladin"],
[1,"châtiment tonitruant","Thunderous Smite","Évocation","","Action bonus, juste après avoir touché","Personnelle","Instantanée","+2d6 dégâts de tonnerre ; JS FOR ou la cible est repoussée de 10 ft et À terre. +1d6 par niveau au-delà du 1er.","Paladin"],
[1,"duel forcé","Compelled Duel","Enchantement","C","Action bonus","30 ft","1 minute","JS SAG ou la cible a le Désavantage pour attaquer d'autres que toi et ne peut s'éloigner volontairement à plus de 30 ft de toi. Cesse si tu t'en prends à un autre ennemi ou si un allié la blesse.","Paladin"],
[1,"grêle d'épines","Hail of Thorns","Invocation","","Action bonus, juste après une attaque à distance","Personnelle","Instantanée","Après un coup à distance : la cible et les créatures à 5 ft d'elle font un JS DEX, 1d10 perforants (moitié si réussi). +1d10 par niveau au-delà du 1er.","Rôdeur"],
[1,"trait ensorcelé","Witch Bolt","Évocation","C","Action","60 ft","1 minute","Attaque de sort à distance : 2d12 foudre. À tes tours suivants, action bonus : 1d12 foudre automatique tant que la cible reste à portée et sans abri total. +1d12 initial par niveau au-delà du 1er.","Ensorceleur,Occultiste,Magicien"],
[2,"cordon de flèches","Cordon of Arrows","Transmutation","","Action","Contact","8 heures","Plante 4 flèches ou carreaux : une créature qui approche à 30 ft ou y finit son tour fait un JS DEX ou subit 2d4 perforants (une munition par fois). Tu peux exclure des créatures.","Rôdeur"],
[2,"couronne de démence","Crown of Madness","Enchantement","C","Action","120 ft","1 minute","Humanoïde : JS SAG ou Charmé ; il doit attaquer au corps à corps une créature que tu désignes. Nouveau JS à la fin de ses tours ; tu dois maintenir le contrôle par une action Magie.","Barde,Ensorceleur,Occultiste,Magicien"],
[2,"nuage de dagues","Cloud of Daggers","Invocation","C","Action","60 ft","1 minute","Cube de 5 ft de dagues : 4d4 tranchants à qui y entre, y finit son tour ou y est pris (1 fois par tour). Action Magie : déplace le cube de 30 ft. +2d4 par niveau au-delà du 2e.","Barde,Ensorceleur,Occultiste,Magicien"],
[2,"vigueur arcanique","Arcane Vigor","Abjuration","","Action bonus","Personnelle","Instantanée","Dépense 1 ou 2 dés de vie et regagne leur total + ton modificateur d'incantation. Un dé de plus par niveau au-delà du 2e.","Ensorceleur,Magicien"],
[3,"cape du croisé","Crusader's Mantle","Évocation","C","Action","Personnelle","1 minute","Aura de 30 ft : toi et tes alliés infligez +1d4 radiants avec les armes et les attaques à mains nues.","Paladin"],
[3,"châtiment aveuglant","Blinding Smite","Évocation","","Action bonus","Personnelle","1 minute","+3d8 radiants et la cible est Aveuglée ; JS CON à la fin de chacun de ses tours pour y mettre fin. +1d8 par niveau au-delà du 3e.","Paladin"],
[3,"convocation de mort-vivant","Summon Undead","Nécromancie","CM","Action","90 ft","1 heure","Un esprit mort-vivant (spectral, putride ou squelettique) combat à tes côtés, juste après ton tour. Son profil dépend du niveau d'emplacement.","Occultiste,Magicien"],
[3,"faim d'Hadar","Hunger of Hadar","Invocation","C","Action","150 ft","1 minute","Sphère de ténèbres de 20 ft de rayon, terrain difficile, créatures Aveuglées. 2d6 froid au début du tour, JS DEX ou 2d6 acide en fin de tour. +1d6 à l'un des deux par niveau au-delà du 3e.","Occultiste"],
[3,"flèche de foudre","Lightning Arrow","Transmutation","","Action bonus, juste après une attaque à distance","Personnelle","Instantanée","L'attaque à distance devient un éclair : 4d8 foudre (moitié si raté), puis créatures à 10 ft : JS DEX, 2d8 foudre (moitié si réussi). +1d8 aux deux par niveau au-delà du 3e.","Rôdeur"],
[3,"invocation de barrage","Conjure Barrage","Invocation","M","Action","Personnelle","Instantanée","Cône de 60 ft d'armes spectrales : créatures de ton choix, JS DEX, 5d8 force (moitié si réussi). +1d8 par niveau au-delà du 3e.","Rôdeur"],
[4,"aura de pureté","Aura of Purity","Abjuration","C","Action","Personnelle","10 minutes","Aura de 30 ft : toi et tes alliés avez la résistance au poison et l'Avantage aux JS contre Aveuglé, Charmé, Assourdi, Effrayé, Paralysé, Empoisonné et Étourdi.","Clerc,Paladin"],
[4,"châtiment étourdissant","Staggering Smite","Enchantement","","Action bonus, juste après avoir touché","Personnelle","Instantanée","+4d6 psychiques ; JS SAG ou la cible est Étourdie jusqu'à la fin de ton prochain tour. +1d6 par niveau au-delà du 4e.","Paladin"],
[4,"convocation d'aberration","Summon Aberration","Invocation","CM","Action","90 ft","1 heure","Un esprit aberrant (tyrannoïde, flagelleur mental ou slaad) combat à tes côtés, juste après ton tour. Son profil dépend du niveau d'emplacement.","Occultiste,Magicien"],
[4,"convocation de créature artificielle","Summon Construct","Invocation","CM","Action","90 ft","1 heure","Un esprit artificiel (argile, métal ou pierre) combat à tes côtés, juste après ton tour. Son profil dépend du niveau d'emplacement.","Magicien"],
[5,"carquois magique","Swift Quiver","Transmutation","C","Action bonus","Personnelle","1 minute","À l'incantation puis par une action bonus : deux attaques avec un arc ou une arbalète ; les munitions sont créées par le sort.","Rôdeur"],
[5,"cercle de pouvoir","Circle of Power","Abjuration","C","Action","Personnelle","10 minutes","Aura de 30 ft : toi et tes alliés avez l'Avantage aux JS contre la magie ; un JS réussi contre un effet « moitié des dégâts » n'inflige aucun dégât.","Clerc,Paladin,Magicien"],
[5,"châtiment de bannissement","Banishing Smite","Invocation","C","Action bonus","Personnelle","1 minute","+5d10 force ; si la cible tombe à 50 PV ou moins, JS CHA ou elle est bannie dans un demi-plan (Neutralisée) jusqu'à la fin du sort.","Paladin"],
[5,"convocation de céleste","Summon Celestial","Invocation","CM","Action","90 ft","1 heure","Un esprit céleste (vengeur ou défenseur) combat à tes côtés, juste après ton tour. Son profil dépend du niveau d'emplacement.","Clerc,Paladin"],
[5,"décharge synaptique","Synaptic Static","Enchantement","","Action","120 ft","Instantanée","Sphère de 20 ft : JS INT, 8d6 psychiques (moitié si réussi). En cas d'échec, −1d6 aux attaques, tests et JS de Concentration pendant 1 min (nouveau JS chaque tour).","Barde,Ensorceleur,Occultiste,Magicien"],
[5,"frappe du vent d'acier","Steel Wind Strike","Invocation","","Action","30 ft","Instantanée","Jusqu'à 5 créatures à portée : attaque de sort au corps à corps, 6d10 force chacune. Tu te téléportes ensuite près de l'une d'elles.","Rôdeur,Magicien"],
[5,"invocation de volée","Conjure Volley","Invocation","","Action","150 ft","Instantanée","Pluie d'armes spectrales dans un cylindre de 40 ft de rayon : créatures de ton choix, JS DEX, 8d8 force (moitié si réussi).","Rôdeur"],
[5,"présence royale de Yolande","Yolande's Regal Presence","Enchantement","C","Action","Personnelle","1 minute","Aura de 10 ft : une créature qui y entre ou y finit son tour fait un JS SAG, 4d6 psychiques, À terre et repoussée de 10 ft (moitié des dégâts seulement si réussi).","Barde,Magicien"],
[5,"tempête radieuse de Jallarzi","Jallarzi's Storm of Radiance","Évocation","C","Action","120 ft","1 minute","Cylindre de 10 ft de rayon : créatures Aveuglées, Assourdies, sans sorts à composante verbale ; JS CON, 2d10 radiants + 2d10 tonnerre (moitié si réussi). +1d10 de chaque par niveau au-delà du 5e.","Occultiste,Magicien"],
[5,"vague destructrice","Destructive Wave","Évocation","","Action","Personnelle","Instantanée","Créatures de ton choix à 30 ft : JS CON, 5d6 tonnerre + 5d6 radiants ou nécrotiques et À terre ; moitié des dégâts seulement si réussi.","Paladin"],
[6,"chaudron bouillonnant de Tasha","Tasha's Bubbling Cauldron","Invocation","M","Action","5 ft","10 minutes","Un chaudron produit une potion commune ou peu commune de ton choix, en autant d'exemplaires que ton modificateur d'incantation. Action bonus pour en prendre une.","Occultiste,Magicien"],
[6,"convocation de fiélon","Summon Fiend","Invocation","CM","Action","90 ft","1 heure","Un esprit fiélon (démon, diable ou yugoloth) combat à tes côtés, juste après ton tour. Son profil dépend du niveau d'emplacement.","Occultiste,Magicien"],
[6,"portail arcanique","Arcane Gate","Invocation","C","Action","500 ft","10 minutes","Deux portails reliés, l'un à portée et l'autre à 10 ft de toi : ce qui entre par l'un ressort par l'autre. Action bonus : changer leur côté ouvert.","Ensorceleur,Occultiste,Magicien"],
[7,"mot de pouvoir fortifiant","Power Word Fortify","Enchantement","","Action","60 ft","Instantanée","Jusqu'à 6 créatures à portée : répartis 120 PV temporaires entre elles.","Barde,Clerc"],
[8,"télépathie","Telepathy","Divination","","Action","Illimitée","24 heures","Lien télépathique avec une créature consentante que tu connais, n'importe où sur le même plan : vous échangez mots, images et sensations.","Magicien"]
];
const PHB_CLASSES = {
 "Thorn Whip": "Druide",
 "Thunderclap": "Barde,Druide,Ensorceleur,Occultiste,Magicien",
 "Beast Sense": "Druide,Rôdeur",
 "Summon Beast": "Druide,Rôdeur",
 "Aura of Vitality": "Clerc,Druide,Paladin",
 "Elemental Weapon": "Druide,Paladin,Rôdeur",
 "Feign Death": "Barde,Clerc,Druide,Magicien",
 "Summon Fey": "Druide,Rôdeur,Occultiste,Magicien",
 "Fount of Moonlight": "Barde,Druide",
 "Grasping Vine": "Druide,Rôdeur",
 "Summon Elemental": "Druide,Rôdeur,Magicien"
};
