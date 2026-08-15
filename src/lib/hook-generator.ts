import type { Report } from "./report";

const templatesByNiche: Record<string, string[]> = {
  "Tech / IA": [
    "3 outils IA qui font en 10 min ce que tu fais en 2h (le 3ème est gratuit)",
    "J'ai testé {{tool}} pendant 30 jours : voici ce qui a vraiment changé",
    "Pourquoi 90% des gens utilisent mal {{topic}} ?",
    "Le prompt IA que tout le monde ignore (résultat instantané)",
    "Ce logiciel a remplacé 3 abonnements dans mon workflow",
  ],
  Finance: [
    "J'ai épargné {{amount}} en 6 mois avec cette méthode oubliée",
    "3 erreurs d'argent que tu répètes chaque mois",
    "Pourquoi ton salaire ne décolle pas (la vraie raison)",
    "Ce compte à {{rate}}% existe encore en 2026",
    "J'ai calculé le coût réel de {{topic}} : le résultat choque",
  ],
  Sport: [
    "L'exercice que tout le monde fait mal (et qui bloque tes résultats)",
    "J'ai transformé {{goal}} en 90 jours avec cette routine",
    "3 mythes du sport qui te font perdre du temps",
    "Pourquoi tes séances ne donnent rien (même si tu transpires)",
    "Le hack {{topic}} que les coachs gardent pour eux",
  ],
  Cuisine: [
    "Cette recette à 3 ingrédients a cartonné chez mes abonnés",
    "J'ai reproduit le plat à {{price}}€ pour 10 fois moins cher",
    "L'erreur que tout le monde fait avec {{topic}}",
    "Le plat que je prépare quand j'ai 10 min et 0 motivation",
    "3 astuces de chef pro pour sublimer tes {{topic}}",
  ],
  Mode: [
    "3 pièces qui élèvent n'importe quelle tenue à petit prix",
    "Pourquoi tu portes mal cette tendance (correction en 60s)",
    "J'ai relooké cette tenue avec seulement {{price}}€",
    "Le détail mode qui change tout et que personne ne remarque",
    "Ce style {{topic}} va dominer cette année",
  ],
  Voyage: [
    "Ce spot à {{price}}€/nuit vaut mieux qu'un hôtel à 5 étoiles",
    "J'ai découvert {{place}} par hasard : voici ce qu'il faut savoir",
    "3 astuces pour payer tes billets d'avion 2x moins cher",
    "Pourquoi tout le monde va vouloir aller à {{place}} cette année",
    "Le voyage de 3 jours que je recommande à tous mes amis",
  ],
  Musique: [
    "Cette prod a été faite en 10 minutes (écoute le résultat)",
    "3 samples gratuits que tu devrais utiliser cette semaine",
    "Pourquoi ce morceau marche sur TikTok ?",
    "J'ai recréé le son de {{artist}} avec 0 logiciel payant",
    "Le secret des intros qui retiennent les gens 3 secondes de plus",
  ],
  Gaming: [
    "Ce glitch de {{game}} change tout (encore dispo)",
    "J'ai battu ce boss après {{number}} essais : voici ma strat",
    "3 réglages cachés qui améliorent ton aim instantanément",
    "Pourquoi les pros font ça au début de chaque game",
    "La map que tout le monde devrait connaître dans {{game}}",
  ],
  "Éducation / Coaching": [
    "Ce que j'aurais aimé savoir avant de commencer {{topic}}",
    "3 questions qui te font progresser 10x plus vite",
    "Pourquoi tu apprends lentement (et comment corriger)",
    "J'ai aidé {{number}} personnes à maîtriser {{topic}} : voici la méthode",
    "La technique d'apprentissage que personne ne t'enseigne",
  ],
  "Humour / Divertissement": [
    "Ce type de personne que tu reconnais forcément",
    "POV : tu as un ami qui {{situation}}",
    "3 situations gênantes qu'on vit tous (sauf si tu mens)",
    "J'ai refait cette tendance mais avec un twist de fou",
    "Tu vas reconnaître quelqu'un dans cette vidéo",
  ],
  "Lifestyle / Bien-être": [
    "3 habitudes matinales qui m'ont changé la vie en 30 jours",
    "Ce que j'ai arrêté de faire et qui a tout amélioré",
    "Pourquoi tu te réveilles fatigué (même avec 8h de sommeil)",
    "J'ai testé {{topic}} pendant 1 semaine : verdict honnête",
    "Le rituel du soir que je conseille à tout le monde",
  ],
  "Business / Marketing": [
    "Ce post a généré {{amount}}€ avec 0 budget pub",
    "3 erreurs de contenu qui tuent ta croissance",
    "Pourquoi ta page stagne à {{number}} abonnés",
    "J'ai découvert ce format qui convertit 3x mieux",
    "La stratégie de contenu que j'utilise pour chaque client",
  ],
  default: [
    "3 choses que personne ne te dit sur {{topic}}",
    "J'ai testé {{topic}} pendant 30 jours : voici le résultat",
    "Pourquoi tes {{topic}} ne fonctionnent pas (encore)",
    "Le hack {{topic}} que les pros gardent secrets",
    "Cette vidéo sur {{topic}} a explosé : voici ce qu'elle a de différent",
  ],
};

const genericTemplates = [
  "3 choses que personne ne te dit sur {{topic}}",
  "J'ai testé {{topic}} pendant 30 jours : voici le résultat",
  "Pourquoi tes {{topic}} ne fonctionnent pas (encore)",
  "Le hack {{topic}} que les pros gardent secrets",
  "Cette vidéo sur {{topic}} a explosé : voici ce qu'elle a de différent",
  "Le seul conseil sur {{topic}} dont tu as vraiment besoin",
  "J'ai demandé à 100 experts de {{topic}} leur meilleur astuce",
  "Stop ce que tu fais sur {{topic}} et regarde ça",
  "J'ai analysé {{number}} vidéos sur {{topic}} : voici le pattern",
  "Ce mythe sur {{topic}} te fait perdre du temps",
];

function pick<T>(arr: T[], count: number): T[] {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

function replaceVars(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? "");
}

function cleanHashtag(h: string) {
  return h.replace(/^#/, "").toLowerCase();
}

export function generateHooks(report: Report, count = 5): string[] {
  if (report.kind !== "profile") return [];

  const niche = report.niche?.name || "default";
  const templates = templatesByNiche[niche] || templatesByNiche["default"] || genericTemplates;

  // Extract topic from hashtags, top video descriptions, or niche
  const hashtags = report.recent
    ?.flatMap((v) => v.hashtags.map(cleanHashtag))
    .filter((h, i, arr) => h && arr.indexOf(h) === i)
    .slice(0, 10) || [];

  const topHashtag =
    report.hashtagStats
      ?.filter((h) => h.count >= 2)
      .sort((a, b) => b.avgViews - a.avgViews)[0]?.tag ||
    hashtags[0] ||
    niche;

  const topDesc =
    report.topVideos?.byViews[0]?.desc
      .replace(/#/g, "")
      .trim()
      .split(" ")[0] || "";

  const topic = topDesc || topHashtag || niche;

  const vars: Record<string, string> = {
    topic: topic,
    Topic: topic.charAt(0).toUpperCase() + topic.slice(1),
    hashtag: topHashtag ? `#${topHashtag.replace(/^#/, "")}` : "#trend",
    amount: "1 000",
    price: "20",
    rate: "4",
    number: "50",
    place: "ce spot",
    game: "ce jeu",
    artist: "cet artiste",
    tool: "cet outil",
    goal: "ton objectif",
    situation: "fait ça",
  };

  // Custom templates from top video patterns
  const custom: string[] = [];
  if (report.topVideos) {
    const best = report.topVideos.byViews[0];
    if (best) {
      const shortDesc = best.desc.replace(/#/g, "").trim().slice(0, 40) || "Ta vidéo la plus vue";
      custom.push(`J'ai refait le format de "${shortDesc}" : voici le résultat`);
      custom.push(`Pourquoi cette vidéo a fait ${best.views.toLocaleString("fr-FR")} vues ?`);
    }
    if (report.topVideos.patterns.length > 0) {
      const durationPattern = report.topVideos.patterns.find((p) =>
        p.label.includes("Durée"),
      );
      if (durationPattern) {
        custom.push(
          `J'ai testé des vidéos de ${durationPattern.value.replace(/[^0-9]/g, "")}s : les stats parlent d'elles-mêmes`,
        );
      }
    }
  }

  const all = [...custom, ...templates];
  const selected = pick(all, Math.min(count, all.length));
  return selected.map((t) => replaceVars(t, vars)).filter(Boolean);
}
