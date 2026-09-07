import { notifyLocalChange } from "@/lib/cloud-sync";
import type { Report } from "@/lib/report";

// Calendrier de contenu : plan de 7 jours généré localement à partir de la
// dernière analyse (niche, créneau horaire réel, formats gagnants, hashtags).
// Aucune donnée inventée côté source : tout part du rapport TikTok chargé.

export type CalendarItem = {
  id: string;
  dayIndex: number;
  dateISO: string;
  dayLabel: string;
  time: string;
  slot: string;
  idea: string;
  hook: string;
  cta: string;
  duration: number;
  hashtags: string[];
  done: boolean;
};

export type CalendarPlan = {
  pseudo: string;
  niche: string;
  createdAt: string;
  items: CalendarItem[];
};

const KEY = "viralscan:calendar";

const SLOT_TIME: Record<string, string> = {
  "6h-9h": "07:30",
  "9h-12h": "10:30",
  "12h-15h": "13:00",
  "15h-18h": "16:30",
  "18h-21h": "19:00",
  "21h-00h": "21:30",
  "00h-6h": "01:00",
};

const CTAS = [
  "La partie 2 arrive demain — suis pour ne pas la rater.",
  "Question fermée en fin de vidéo (A ou B) pour déclencher les commentaires.",
  "Astuce à sauvegarder : termine par « enregistre pour plus tard ».",
  "Info à partager : place le détail utile à envoyer à un ami.",
];

function parseDuration(patterns: { label: string; value: string }[]): number {
  const entry = patterns.find((p) => /durée/i.test(p.label));
  const match = entry?.value.match(/(\d+)/);
  const n = match ? Number(match[1]) : 0;
  return n >= 10 && n <= 180 ? n : 35;
}

function bestSlot(report: Report): { slot: string; time: string } {
  const label = report.timing?.slots[0]?.label;
  if (label && SLOT_TIME[label]) return { slot: label, time: SLOT_TIME[label]! };
  return { slot: "18h-21h", time: "19:00" };
}

function hashtagMix(report: Report): string[] {
  const stats = (report.hashtagStats ?? []).filter((h) => h.lift > 1).map((h) => h.tag);
  const suggested = report.suggestedHashtags ?? [];
  const clean = (t: string) => t.replace(/^#/, "").toLowerCase();
  const mix: string[] = [];
  for (const t of [...stats, ...suggested]) {
    const c = clean(t);
    if (c && !mix.includes(c)) mix.push(c);
    if (mix.length >= 5) break;
  }
  if (mix.length < 3) for (const t of ["pourtoi", "fyp"]) if (!mix.includes(t)) mix.push(t);
  return mix;
}

function buildIdeas(report: Report, niche: string, seed: number): string[] {
  const best = report.topVideos?.byViews[0];
  const bestAngle = best?.desc.replace(/#/g, "").trim().slice(0, 60) || "ton sujet le plus fort";
  const topTags = report.topVideos?.patterns.find((p) => /hashtag/i.test(p.label))?.value ?? "";
  const eng = report.account.grade;

  const pool: string[] = [
    `Série numérotée « ${niche} — Ep. 1 » : le premier épisode d'un sujet que tu peux dérouler sur plusieurs vidéos, c'est ce qui crée l'abonnement.`,
    `Reprends l'angle de ta vidéo la plus vue (« ${bestAngle} ») et traite-le cette fois en avant / après de 15 s, résultat visible dès la 1re seconde.`,
    `Un « ce que personne ne te dit sur ${niche} » avec une accroche choc en 3 mots et une révélation toutes les 10 s.`,
    `Un top 3 rapide (3 plans, 3 textes) sur la question que ton audience se pose le plus dans ${niche}.`,
    `Réponse en vidéo à ton commentaire le plus populaire : cite le pseudo du commentateur, ça relance l'engagement.`,
    `Un tuto / liste enregistrable (« 3 astuces pour ${niche} ») : c'est le format qu'on sauvegarde, signal n°1 pour l'algorithme.`,
    `Un mythe à casser sur ${niche} : « Tout le monde croit que… » puis la vérité en une phrase.`,
    `Reprends le format de ta vidéo la plus partagée et pousse-le en version longue (60 s+) : utile aussi pour la monétisation.`,
  ];
  if (topTags && !/Aucun/.test(topTags)) {
    pool.push(
      `Nouvelle vidéo avec tes hashtags gagnants (${topTags}) mais un angle différent : même audience, nouveau format.`,
    );
  }
  if (/traction|sain/i.test(eng)) {
    pool.push(
      `Bascule ta meilleure série en format long (1 à 3 min) : ton audience réagit déjà bien, autant préparer la monétisation.`,
    );
  } else {
    pool.push(
      `Une vidéo « avant / après » très courte (15 s) avec une question dans les 3 premières secondes pour remonter l'engagement.`,
    );
  }

  // Rotation déterministe par graine : les idées changent à chaque régénération.
  const start = Math.abs(seed) % pool.length;
  return Array.from({ length: pool.length }, (_, i) => pool[(start + i) % pool.length]!);
}

const HOOKS = [
  "Arrête de scroller 3 secondes.",
  "Personne ne te dira ça, mais…",
  "J'ai testé pendant 7 jours, voilà le résultat.",
  "Si tu fais ça, tu perds des vues.",
  "La vérité sur ton sujet en 20 secondes.",
  "Tout le monde croit ça… et c'est faux.",
];

export function generatePlan(report: Report, seed = Date.now()): CalendarPlan {
  const nicheName =
    report.niche.name && report.niche.name !== "Non identifiée"
      ? report.niche.name
      : "ton sujet";
  const { slot, time } = bestSlot(report);
  const tags = hashtagMix(report);
  const ideas = buildIdeas(report, nicheName, seed);
  const duration = parseDuration(report.topVideos?.patterns ?? []);

  const items: CalendarItem[] = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(Date.now() + (i + 1) * 86400000);
    const dateISO = date.toISOString().slice(0, 10);
    const dayLabel = date.toLocaleDateString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "Europe/Paris",
    });
    return {
      id: `d${i + 1}-${dateISO}`,
      dayIndex: i,
      dateISO,
      dayLabel: dayLabel.charAt(0).toUpperCase() + dayLabel.slice(1),
      time,
      slot,
      idea: ideas[i]!,
      hook: HOOKS[(Math.abs(seed) + i) % HOOKS.length]!,
      cta: CTAS[i % CTAS.length]!,
      duration,
      hashtags: tags,
      done: false,
    };
  });

  return {
    pseudo: report.author?.uniqueId ?? "compte",
    niche: nicheName,
    createdAt: new Date().toISOString(),
    items,
  };
}

export function savePlan(plan: CalendarPlan) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(plan));
  } catch {
    /* stockage indisponible */
  }
  notifyLocalChange();
}

export function loadPlan(): CalendarPlan | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as CalendarPlan) : null;
  } catch {
    return null;
  }
}

export function toggleItemDone(itemId: string): CalendarPlan | null {
  const plan = loadPlan();
  if (!plan) return null;
  plan.items = plan.items.map((it) => (it.id === itemId ? { ...it, done: !it.done } : it));
  savePlan(plan);
  return plan;
}

export function planToCsv(plan: CalendarPlan): string {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const rows = [
    ["Date", "Heure", "Idée", "Accroche", "Appel à l'action", "Durée (s)", "Hashtags", "Publié"].map(esc).join(","),
    ...plan.items.map((it) =>
      [
        it.dateISO,
        it.time,
        it.idea,
        it.hook,
        it.cta,
        String(it.duration),
        it.hashtags.map((t) => `#${t}`).join(" "),
        it.done ? "oui" : "non",
      ]
        .map(esc)
        .join(","),
    ),
  ];
  return rows.join("\n");
}
