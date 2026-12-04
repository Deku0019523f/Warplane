// PROJECT CORVID — données de la campagne (Phase 1 : chapitres 1 à 8). Aucune dépendance (testable sous Node).
// Référence narrative : HISTOIRE_PROJECT.md. Chapitres 9 à 15 : guerre spatiale (space:true).
//
// Objectifs (type) :
//   recon    : approcher chaque vaisseau et le scanner (rester dans le rayon `r` pendant `scan` s)
//   intercept: détruire `kills` chasseurs aliens (vagues)
//   defend   : empêcher la destruction de la base/ville pendant `duration` s
//   salvage  : récupérer `n` noyaux Aether (traverser les caches)
//   capture  : détruire les tourelles puis rester près de l'épave pendant `hold` s
//   launch   : atteindre l'altitude `alt` et la tenir `hold` s
//   destroy  : détruire tous les navires (spawn.fleet) de la flotte ennemie
// Phase 2 : `space:true` sur le chapitre (pas de sol), spawn.stations / spawn.fleet / spawn.cachePts en coordonnées [x, y, z] relatives à SPACE_Y.
// Déclencheurs radio : { at: secondes } | { on: 'kill', n } | { on: 'progress', f: 0..1 } | { on: 'hurt', f: part de dégâts } | { on: 'wave', n }

export const SEASONS = {
  1: { id: 1, title: 'EARTHFALL', sub: "L'invasion extraterrestre et la guerre dans le ciel terrestre" },
  2: { id: 2, title: 'CORVID RISING', sub: 'La conquête des technologies extraterrestres et le départ dans l’espace' },
  3: { id: 3, title: 'BEYOND THE STARS', sub: 'La guerre interplanétaire et la véritable origine du conflit' },
};

export const CHAPTERS = [
  {
    id: 1, title: 'Premier contact', act: 'Prologue', season: 1, theme: 'day', time: 900,
    mission: 'Reconnaissance des vaisseaux',
    briefing: [
      '2089. Des centaines de vaisseaux inconnus sont apparus dans notre atmosphère. Aucun n’a tiré. Ils restent immobiles au-dessus de nos villes et semblent… observer.',
      'Le programme CORVID vous confie la première reconnaissance rapprochée. Survolez les trois vaisseaux désignés et laissez vos capteurs les scanner.',
      'Ordre formel : NE TIREZ PAS. Un seul coup de feu pourrait déclencher une guerre.',
    ],
    objective: { type: 'recon', n: 3, r: 650, scan: 4, label: 'Scanner les vaisseaux' },
    spawn: { motherships: 3, fighters: 0 },
    radio: [
      { at: 3, who: 'QG CORVID', text: 'Ici le QG. Trois cibles sur votre radar. Approchez sans geste hostile.' },
      { on: 'progress', f: 0.34, who: 'Dr Vasseur', text: 'Premier scan reçu… cette coque ne ressemble à aucun alliage connu.' },
      { on: 'progress', f: 0.67, who: 'Dr Vasseur', text: 'Ils émettent un signal. L’IA tente de le traduire.' },
      { on: 'progress', f: 1, who: 'QG CORVID', text: '« Nous ne sommes pas venus conquérir votre monde… » Message traduit. Retour à la base, pilote.' },
    ],
    debrief: 'Le message est clair : « Nous sommes venus récupérer ce qui nous appartient. » Personne ne sait ce que cela signifie. Pas encore.',
    unlock: null,
  },
  {
    id: 2, title: 'Défense aérienne', act: 'Acte I', season: 1, theme: 'sunset', time: 600,
    mission: 'Protéger une base militaire',
    briefing: [
      'L’opération clandestine a échoué. Un vaisseau de défense a rasé une de nos installations : des milliers de morts. Les visiteurs nous considèrent désormais comme hostiles.',
      'Leurs chasseurs fondent sur la base de Port-Aether. Votre MiG-23 modifié est le seul appareil prêt au décollage.',
      'Tenez 4 minutes : abattez les chasseurs avant qu’ils ne détruisent la base.',
    ],
    objective: { type: 'defend', duration: 240, base: 'base', hp: 900, label: 'Défendre la base' },
    spawn: { waves: [{ at: 4, n: 2 }, { at: 60, n: 2 }, { at: 120, n: 3 }, { at: 180, n: 3 }], island: true },
    radio: [
      { at: 2, who: 'Cdt Reyes', text: 'Alerte rouge ! Chasseurs inconnus au secteur nord. Défendez la base !' },
      { on: 'wave', n: 2, who: 'Cdt Reyes', text: 'Seconde vague en approche. Ils visent les hangars !' },
      { on: 'hurt', f: 0.5, who: 'QG CORVID', text: 'Votre appareil est endommagé. Tenez bon, pilote.' },
      { on: 'progress', f: 0.75, who: 'Cdt Reyes', text: 'Plus qu’une minute ! La base tient grâce à vous.' },
    ],
    debrief: 'La base tient, mais les chasseurs ne semblent pas revenir pour l’énergie : ils cherchent quelque chose. Les pertes humaines sont lourdes.',
    unlock: null,
  },
  {
    id: 3, title: 'Première offensive', act: 'Acte I', season: 1, theme: 'day', time: 900,
    mission: 'Éliminer les chasseurs extraterrestres',
    briefing: [
      'Les avions conventionnels ne tiennent pas face à leurs appareils. Le programme CORVID a besoin de données de combat réels.',
      'Une patrouille de huit chasseurs survole la zone. Interceptez-les. Leurs manœuvres sont imprévisibles : ne restez jamais en ligne droite.',
    ],
    objective: { type: 'intercept', kills: 8, label: 'Abattre les chasseurs' },
    spawn: { waves: [{ at: 3, n: 3 }, { at: 45, n: 3 }, { at: 100, n: 2 }] },
    radio: [
      { at: 3, who: 'QG CORVID', text: 'Contacts multiples. Ils sont rapides : utilisez les missiles à distance, le canon de près.' },
      { on: 'kill', n: 1, who: 'Cdt Reyes', text: 'Un de moins ! Ils brûlent comme les nôtres.' },
      { on: 'progress', f: 0.5, who: 'Dr Vasseur', text: 'Vos caméras captent leur propulsion : aucune flamme, aucun échappement…' },
      { on: 'hurt', f: 0.6, who: 'QG CORVID', text: 'Utilisez vos leurres (X) contre leurs tirs guidés.' },
    ],
    debrief: 'Les chasseurs sont vulnérables, mais ils combattent en groupe. Les débris récupérés contiennent une substance inconnue : le Noyau Aether.',
    unlock: null,
  },
  {
    id: 4, title: 'Opération Aether', act: 'Acte I', season: 1, theme: 'desert', time: 900,
    mission: 'Récupérer des ressources',
    briefing: [
      'Le Noyau Aether alimente toute leur technologie. Des fragments sont dispersés autour d’une station de collecte ennemie.',
      'Traversez les 5 caches lumineuses pour les récupérer. Les tourelles de défense et quelques chasseurs vous attendent.',
      'Si l’opération réussit, le programme CORVID pourra enfin rétro-concevoir leur énergie.',
    ],
    objective: { type: 'salvage', n: 5, label: 'Noyaux Aether récupérés' },
    spawn: { caches: 5, turrets: 4, waves: [{ at: 20, n: 2 }, { at: 90, n: 2 }], island: true },
    radio: [
      { at: 3, who: 'Dr Vasseur', text: 'Les noyaux brillent sur votre radar (losanges bleus). Passez simplement au travers.' },
      { on: 'progress', f: 0.4, who: 'Dr Vasseur', text: 'Deux noyaux en sécurité ! L’énergie mesurée dépasse tout ce que nous connaissons.' },
      { on: 'hurt', f: 0.5, who: 'QG CORVID', text: 'Blindage à 50 %. Ne vous obstinez pas sous les tourelles.' },
    ],
    debrief: 'Le Noyau Aether permet de moderniser vos appareils. Le FSW-1 Corvid, prototype à aile inversée, est désormais disponible au hangar.',
    unlock: 'corvid',
  },
  {
    id: 5, title: 'Le dernier rempart', act: 'Acte I', season: 1, theme: 'storm', time: 600,
    mission: 'Défendre une ville',
    briefing: [
      'Les grandes villes sont évacuées une à une, mais Nouvelle-Dakar abrite encore 200 000 civils en attente d’évacuation.',
      'Une flotte de chasseurs approche sous l’orage. Tenez 5 minutes, le temps que les convois quittent la ville.',
    ],
    objective: { type: 'defend', duration: 300, base: 'city', hp: 1200, label: 'Défendre la ville' },
    spawn: { waves: [{ at: 4, n: 3 }, { at: 70, n: 3 }, { at: 140, n: 4 }, { at: 220, n: 4 }], island: true },
    radio: [
      { at: 2, who: 'Cdt Reyes', text: 'La ville est notre dernier rempart. Les convois sont en route.' },
      { on: 'wave', n: 2, who: 'Cdt Reyes', text: 'Ils reviennent plus nombreux ! Gardez-les loin des tours !' },
      { on: 'progress', f: 0.5, who: 'QG CORVID', text: 'Mi-parcours. Les convois ont passé le premier pont.' },
      { on: 'hurt', f: 0.6, who: 'QG CORVID', text: 'Vous êtes touché. Si vous tombez, la ville tombe.' },
    ],
    debrief: 'Les convois sont saufs. Mais l’ennemi a laissé derrière lui une carcasse intacte : un vaisseau endommagé. L’opportunité de la guerre.',
    unlock: null,
  },
  {
    id: 6, title: 'Le vaisseau abandonné', act: 'Acte II', season: 2, theme: 'sunset', time: 900,
    mission: 'Capturer un appareil extraterrestre',
    briefing: [
      'Un immense vaisseau ennemi gît endommagé au-dessus de l’océan, rempli de Noyaux Aether. Les forces d’assaut attendent que le ciel soit dégagé.',
      'Détruisez ses tourelles de défense, puis tenez la zone pendant que les équipes prennent le contrôle.',
    ],
    objective: { type: 'capture', turrets: 5, hold: 12, label: 'Neutraliser les défenses' },
    spawn: { derelict: true, turrets: 5, waves: [{ at: 30, n: 2 }, { at: 100, n: 3 }] },
    radio: [
      { at: 3, who: 'Cdt Reyes', text: 'Voilà le vaisseau. Cinq tourelles actives. Dégagez-les une à une.' },
      { on: 'progress', f: 1, who: 'QG CORVID', text: 'Défenses neutralisées ! Maintenez la zone, l’assaut commence.' },
      { on: 'hurt', f: 0.5, who: 'QG CORVID', text: 'Éloignez-vous des tourelles restantes, vous êtes trop exposé.' },
    ],
    debrief: 'Le vaisseau est à nous. Problème : il n’a pas assez d’énergie pour quitter l’atmosphère. Il faudra voler des composants énergétiques aux ennemis.',
    unlock: null,
  },
  {
    id: 7, title: 'CORVID-01', act: 'Acte II', season: 2, theme: 'storm', time: 900,
    mission: 'Récupérer les composants nécessaires',
    briefing: [
      'Pour réactiver la propulsion interstellaire du vaisseau, six composants énergétiques doivent être récupérés sur les convois ennemis.',
      'Les scientifiques l’ont déjà baptisé CORVID-01. Il sera le premier appareil humain capable de voyager dans l’espace.',
      'Récupérez les composants (losanges bleus) sous le feu des chasseurs adverses.',
    ],
    objective: { type: 'salvage', n: 6, label: 'Composants récupérés' },
    spawn: { caches: 6, turrets: 3, waves: [{ at: 10, n: 3 }, { at: 70, n: 3 }, { at: 130, n: 3 }] },
    radio: [
      { at: 3, who: 'Dr Vasseur', text: 'Six composants, pas un de moins. CORVID-01 compte sur vous.' },
      { on: 'progress', f: 0.5, who: 'Dr Vasseur', text: 'Trois sur six ! Les générateurs commencent à répondre.' },
      { on: 'hurt', f: 0.5, who: 'QG CORVID', text: 'Les chasseurs se concentrent sur vous. Mobilité, pilote !' },
    ],
    debrief: 'Les générateurs rugissent. Pendant ce temps, une partie de l’humanité doute : et si les visiteurs ne voulaient que récupérer ce qui leur appartient ?',
    unlock: null,
  },
  {
    id: 8, title: 'Décollage', act: 'Acte II → III', season: 2, theme: 'night', time: 600,
    mission: 'Quitter la Terre',
    briefing: [
      'CORVID-01 est prêt. Pour la première fois, l’humanité va quitter sa planète pour combattre sur le territoire ennemi.',
      'Escortez le vaisseau : montez jusqu’à 6 800 m et tenez l’altitude. Les chasseurs tenteront de vous barrer la route.',
    ],
    objective: { type: 'launch', alt: 6800, hold: 5, label: 'Atteindre l’altitude orbitale' },
    spawn: { waves: [{ at: 8, n: 3 }, { at: 50, n: 4 }, { at: 100, n: 4 }] },
    radio: [
      { at: 3, who: 'QG CORVID', text: 'CORVID-01 en phase de poussée. Suivez-le vers le haut !' },
      { on: 'progress', f: 0.5, who: 'Cdt Reyes', text: 'À mi-chemin. Le ciel change de couleur…' },
      { on: 'progress', f: 1, who: 'QG CORVID', text: 'Altitude atteinte. Au revoir, la Terre. Bonne chance, pilote.' },
    ],
    debrief: 'CORVID-01 quitte l’atmosphère. Devant vous : l’inconnu. La Saison 2 s’achève : la guerre spatiale commence.',
    unlock: null,
  },
  // ------------------------------------------------------------ Phase 2 : guerre spatiale (space:true)
  {
    id: 9, title: "L'inconnu", act: 'Acte III', season: 3, theme: 'orbit', space: true, time: 900,
    mission: 'Première sortie spatiale',
    briefing: [
      'Au-dessus de l’atmosphère, le silence est total. CORVID-01 file vers l’orbite haute ; derrière vous, la Terre n’est plus qu’une bille bleue.',
      'Les capteurs détectent deux structures artificielles dérivant dans le vide : des relais abandonnés, ou des postes d’observation. Scannez-les.',
      'Les lois du vol ont changé : pas de sol, pas de ciel — seulement vous et les étoiles.',
    ],
    objective: { type: 'recon', n: 2, r: 700, scan: 4, label: 'Scanner les structures' },
    spawn: { stations: [{ model: 'station01', len: 600, at: [0, 0, 2500] }, { model: 'station05', len: 520, at: [2200, 350, 5200], yaw: 1.1 }], waves: [{ at: 75, n: 2 }] },
    radio: [
      { at: 3, who: 'CORVID-01', text: 'Systèmes nominaux. Altitude orbitale atteinte. Deux contacts passifs devant vous.' },
      { on: 'progress', f: 0.5, who: 'Dr Vasseur', text: 'Premier relais scanné : technologie Aether, mais bien plus ancienne que celle des visiteurs.' },
      { on: 'wave', n: 1, who: 'CORVID-01', text: 'Contacts hostiles ! Des chasseurs sortent de nulle part. Ils nous guettaient.' },
      { on: 'progress', f: 1, who: 'QG CORVID', text: 'Données reçues. Cap vers la bordure du secteur, pilote.' },
    ],
    debrief: 'Les relais pointaient tous vers la même direction : un territoire que personne n’a jamais cartographié.',
    unlock: null,
  },
  {
    id: 10, title: 'Zone hostile', act: 'Acte III', season: 3, theme: 'hostile', space: true, time: 900,
    mission: 'Traverser un territoire ennemi',
    briefing: [
      'La seule route vers l’origine du signal traverse un territoire contrôlé par les aliens. Pas de carte, pas de renforts.',
      'Des balises de navigation jalonnent le couloir. Franchissez-les toutes, dans l’ordre que vous voulez, sans vous faire clouer sur place.',
    ],
    objective: { type: 'salvage', n: 6, label: 'Franchir les balises' },
    spawn: {
      cachePts: [[0, 0, 2500], [900, 250, 4500], [-600, -200, 6500], [700, 150, 8500], [-300, 300, 10500], [400, 0, 12500]],
      waves: [{ at: 20, n: 2 }, { at: 70, n: 3 }, { at: 130, n: 3 }, { at: 200, n: 4 }],
    },
    radio: [
      { at: 3, who: 'QG CORVID', text: 'Première balise en vue. Restez groupé sur le couloir.' },
      { on: 'wave', n: 2, who: 'CORVID-01', text: 'Chasseurs en approche : ils savent que nous sommes là.' },
      { on: 'progress', f: 0.5, who: 'Dr Vasseur', text: 'Mi-parcours. Les signaux ennemis saturent mes capteurs.' },
      { on: 'hurt', f: 0.5, who: 'QG CORVID', text: 'Coque à 50 %. Ne vous arrêtez pas !' },
    ],
    debrief: 'Vous avez traversé la zone. Derrière : une flotte entière, immobile, qui semble attendre.',
    unlock: null,
  },
  {
    id: 11, title: 'La flotte', act: 'Acte III', season: 3, theme: 'nebula', space: true, time: 1000,
    mission: 'Affronter une armada extraterrestre',
    briefing: [
      'Au cœur de la nébuleuse, une escadre alien monte la garde. Les capteurs comptent quatre bâtiments de ligne.',
      'Détruisez-les un par un : visez les moteurs et utilisez vos missiles. Leurs chasseurs vont intervenir.',
    ],
    objective: { type: 'destroy', label: 'Détruire les navires ennemis' },
    spawn: {
      fleet: [
        { model: 'frigate01', len: 120, at: [-500, 0, 3500], hp: 220, turrets: 2 },
        { model: 'destroyer01', len: 160, at: [600, 200, 4500], yaw: 0.3, hp: 320, turrets: 3 },
        { model: 'frigate03', len: 120, at: [0, -250, 6000], yaw: -0.4, hp: 220, turrets: 2 },
        { model: 'cruiser01', len: 260, at: [-300, 100, 7500], yaw: 0.2, hp: 520, turrets: 4 },
      ],
      waves: [{ at: 45, n: 2 }, { at: 110, n: 3 }, { at: 180, n: 3 }],
    },
    radio: [
      { at: 3, who: 'CORVID-01', text: 'Quatre signatures majeures. Armes en alerte.' },
      { on: 'progress', f: 0.5, who: 'Cdt Reyes', text: 'Deux de moins ! Continuez, leur formation se brise.' },
      { on: 'wave', n: 2, who: 'CORVID-01', text: 'Renforts de chasseurs ennemis, secteur est.' },
      { on: 'progress', f: 1, who: 'QG CORVID', text: 'L’escadre est neutralisée. Vous venez de remporter la première bataille spatiale de l’humanité.' },
    ],
    debrief: 'Dans les épaves, vous captez une transmission en boucle. Ce n’est pas de la propagande : c’est un appel à l’aide.',
    unlock: null,
  },
  {
    id: 12, title: 'Extraction', act: 'Acte III', season: 3, theme: 'orbit', space: true, time: 900,
    mission: 'Voler des ressources dans une station spatiale',
    briefing: [
      'Le CORVID-01 manque de noyaux Aether pour le saut suivant. Une station minière ennemie en stocke des centaines.',
      'Récupérez six noyaux en vol rasant autour de la station. Ses batteries défensives ne vous feront aucun cadeau.',
    ],
    objective: { type: 'salvage', n: 6, label: 'Récupérer les noyaux Aether' },
    spawn: {
      stations: [{ model: 'station02', len: 700, at: [0, 0, 3200], yaw: 0.5, aa: [[0.25, 0.02, 0.1], [-0.25, 0.02, -0.1], [0, 0.05, 0.3], [0, 0.05, -0.3]] }],
      cachePts: [[500, 100, 2800], [-500, 60, 3600], [150, 300, 3300], [-200, -150, 3000], [700, -50, 3800], [-650, 200, 2700]],
      waves: [{ at: 60, n: 2 }, { at: 140, n: 3 }],
    },
    radio: [
      { at: 3, who: 'Dr Vasseur', text: 'Les noyaux sont dans les soutes extérieures. Passez à moins de 120 mètres pour les aspirer.' },
      { on: 'progress', f: 0.5, who: 'Cdt Reyes', text: 'Trois noyaux ! Dépêchez-vous avant les renforts.' },
      { on: 'wave', n: 1, who: 'CORVID-01', text: 'Alerte : la station a lancé ses chasseurs.' },
    ],
    debrief: 'Les noyaux alimentent le saut. Mais dans les soutes, des archives : la flotte alien fuit quelque chose.',
    unlock: null,
  },
  {
    id: 13, title: 'Le signal', act: 'Acte III', season: 3, theme: 'homeworld', space: true, time: 1000,
    mission: 'Découvrir une autre civilisation',
    briefing: [
      'Le signal vient d’un monde habité. Trois stations orbitent autour — d’une architecture différente de celle des envahisseurs.',
      'Une autre espèce. Approchez et scannez : tir interdit sur les stations, mais les chasseurs de la flotte vous ont suivis.',
    ],
    objective: { type: 'recon', n: 3, r: 800, scan: 5, label: 'Établir le contact' },
    spawn: {
      stations: [
        { model: 'station03', len: 650, at: [-300, 0, 3000] },
        { model: 'station06', len: 700, at: [1500, 300, 5200], yaw: 0.8 },
        { model: 'station02', len: 600, at: [-1300, -250, 6500], yaw: -0.6 },
      ],
      waves: [{ at: 100, n: 3 }, { at: 200, n: 3 }],
    },
    radio: [
      { at: 3, who: 'Dr Vasseur', text: 'Ce n’est pas Aether… leur technologie est organique, vivante.' },
      { on: 'progress', f: 0.34, who: 'CORVID-01', text: 'Transmission traduite : « Vous êtes arrivés trop tard — ou trop tôt. »' },
      { on: 'wave', n: 1, who: 'QG CORVID', text: 'La flotte nous a rattrapés. Protégez le contact !' },
      { on: 'progress', f: 1, who: 'Dr Vasseur', text: 'La Terre n’est pas la cible. C’est un champ de bataille.' },
    ],
    debrief: 'Les habitants de ce monde sont en guerre depuis des siècles contre les visiteurs. La Terre se trouvait simplement sur leur chemin… ou sur leur champ de bataille.',
    unlock: null,
  },
  {
    id: 14, title: 'Guerre interplanétaire', act: 'Acte III', season: 3, theme: 'hostile', space: true, time: 1000,
    mission: 'Affronter les forces ennemies',
    briefing: [
      'Les deux camps se battent aux portes du monde natal. Vous êtes l’arme de trop dans une guerre qui n’est pas la vôtre — mais vous êtes là.',
      'Tenez la ligne : abattez 14 chasseurs ennemis avant qu’ils ne percent les défenses.',
    ],
    objective: { type: 'intercept', kills: 14, label: 'Abattre les chasseurs ennemis' },
    spawn: {
      fleet: [{ model: 'gunboat', len: 90, at: [800, 0, 3000], hp: 180, turrets: 2 }],
      waves: [{ at: 4, n: 3 }, { at: 45, n: 3 }, { at: 90, n: 4 }, { at: 140, n: 4 }, { at: 200, n: 4 }],
    },
    radio: [
      { at: 2, who: 'Cdt Reyes', text: 'Tous les pilotes : première ligne de défense. Feu à volonté.' },
      { on: 'kill', n: 7, who: 'QG CORVID', text: 'Sept abattus ! Leur ligne tient encore, ne relâchez pas.' },
      { on: 'hurt', f: 0.6, who: 'CORVID-01', text: 'Intégrité critique. Je recommande le repli.' },
      { on: 'progress', f: 1, who: 'Cdt Reyes', text: 'La ligne est tenue. Le vaisseau amiral approche : c’est lui, ou nous.' },
    ],
    debrief: 'Le vaisseau amiral de la flotte est en vue. Si on le détruit, la guerre s’arrête — ou la vérité éclate.',
    unlock: null,
  },
  {
    id: 15, title: 'Le dernier combat', act: 'Acte III', season: 3, theme: 'nebula', space: true, time: 1200,
    mission: "Découvrir la véritable origine de l'invasion",
    briefing: [
      'Le vaisseau amiral de la flotte alien flotte devant vous, immense. Il porte le cœur de l’Aether : ce que les envahisseurs cherchaient sur Terre.',
      'Détruisez ses batteries et sa coque. Ce combat décidera du sort de deux civilisations.',
    ],
    objective: { type: 'destroy', label: 'Détruire le vaisseau amiral' },
    spawn: {
      fleet: [{ model: 'carrier01', len: 700, at: [0, 0, 4200], hp: 1800, turrets: 8, points: 2000 }],
      waves: [{ at: 20, n: 3 }, { at: 90, n: 4 }, { at: 160, n: 4 }, { at: 240, n: 5 }],
    },
    radio: [
      { at: 3, who: 'CORVID-01', text: 'Cible principale : le vaisseau amiral. Blindage exceptionnel, visez les points chauds.' },
      { on: 'progress', f: 0.5, who: 'Dr Vasseur', text: 'Il dérive. Le noyau d’Aether est instable !' },
      { on: 'hurt', f: 0.7, who: 'QG CORVID', text: 'Vous êtes presque en miettes, pilote. Un dernier effort.' },
      { on: 'progress', f: 1, who: 'Dr Vasseur', text: 'Le noyau s’éteint… Tout s’explique : les visiteurs fuyaient la même menace que l’autre peuple, et la Terre cachait ce qu’ils voulaient sauver.' },
    ],
    debrief: 'L’invasion n’en était pas une : c’était une fuite. Le vaisseau d’origine de l’Aether dort sous la Terre. Un nouvel ennemi se réveille, et l’humanité n’est plus seule. FIN DE LA PHASE 2.',
    unlock: null,
    last: true,
  },
];

// Chapitres annoncés mais pas encore jouables (aucun : la campagne complète est disponible).
export const UPCOMING = [];

export const chapterById = (id) => CHAPTERS.find((c) => c.id === id) || null;

// Progression : { done: [ids], scores: {id: score}, jets: ['mig23', ...], wallet: Aether, upgrades: {jet: {armor:0,...}} }
export const newProgress = () => ({ done: [], scores: {}, jets: ['mig23'], wallet: 0, upgrades: {} });

export function nextChapter(progress) {
  for (const c of CHAPTERS) if (!progress.done.includes(c.id)) return c;
  return CHAPTERS[CHAPTERS.length - 1];
}
export const isUnlocked = (progress, id) => id === 1 || progress.done.includes(id - 1) || progress.done.includes(id);

export function complete(progress, chapter, score) {
  const p = { ...progress, done: [...progress.done], scores: { ...progress.scores }, jets: [...progress.jets] };
  if (!p.done.includes(chapter.id)) p.done.push(chapter.id);
  p.scores[chapter.id] = Math.max(p.scores[chapter.id] || 0, score);
  if (chapter.unlock && !p.jets.includes(chapter.unlock)) p.jets.push(chapter.unlock);
  return p;
}
