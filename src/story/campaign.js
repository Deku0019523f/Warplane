// PROJECT CORVID — données de la campagne (Phase 1 : chapitres 1 à 8). Aucune dépendance (testable sous Node).
// Référence narrative : HISTOIRE_PROJECT.md. Les chapitres 9 à 15 (guerre spatiale) sont listés mais pas encore jouables.
//
// Objectifs (type) :
//   recon    : approcher chaque vaisseau et le scanner (rester dans le rayon `r` pendant `scan` s)
//   intercept: détruire `kills` chasseurs aliens (vagues)
//   defend   : empêcher la destruction de la base/ville pendant `duration` s
//   salvage  : récupérer `n` noyaux Aether (traverser les caches)
//   capture  : détruire les tourelles puis rester près de l'épave pendant `hold` s
//   launch   : atteindre l'altitude `alt` et la tenir `hold` s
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
      'Les avions conventionnels ne tiennent pas face à leurs appareils. Le programme CORVID a besoin de données de combat réelles.',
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
    id: 8, title: 'Décollage', act: 'Acte II → III', season: 2, theme: 'day', time: 600,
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
    debrief: 'CORVID-01 quitte l’atmosphère. Devant vous : l’inconnu. La Saison 2 s’achève — la guerre spatiale commence bientôt.',
    unlock: null,
    last: true,
  },
];

// Chapitres de la Phase 2 : annoncés, pas encore jouables.
export const UPCOMING = [
  [9, "L'inconnu", 'Première sortie spatiale'], [10, 'Zone hostile', 'Traverser un territoire ennemi'],
  [11, 'La flotte', 'Affronter une armada extraterrestre'], [12, 'Extraction', 'Voler des ressources dans une station spatiale'],
  [13, 'Le signal', 'Découvrir une autre civilisation'], [14, 'Guerre interplanétaire', 'Affronter les forces ennemies'],
  [15, 'Le dernier combat', "Découvrir la véritable origine de l'invasion"],
];

export const chapterById = (id) => CHAPTERS.find((c) => c.id === id) || null;

// Progression : { done: [ids], scores: {id: score}, jets: ['mig23', ...] }
export const newProgress = () => ({ done: [], scores: {}, jets: ['mig23'] });

export function nextChapter(progress) {
  for (const c of CHAPTERS) if (!progress.done.includes(c.id)) return c;
  return CHAPTERS[CHAPTERS.length - 1];
}
export const isUnlocked = (progress, id) => id === 1 || progress.done.includes(id - 1) || progress.done.includes(id);

export function complete(progress, chapter, score) {
  const p = { done: [...progress.done], scores: { ...progress.scores }, jets: [...progress.jets] };
  if (!p.done.includes(chapter.id)) p.done.push(chapter.id);
  p.scores[chapter.id] = Math.max(p.scores[chapter.id] || 0, score);
  if (chapter.unlock && !p.jets.includes(chapter.unlock)) p.jets.push(chapter.unlock);
  return p;
}
