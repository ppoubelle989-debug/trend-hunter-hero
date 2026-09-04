import type { Report } from "@/lib/report";

// Génération d'un rapport partageable (Markdown) à partir de la dernière
// analyse chargée. Aucune donnée inventée : uniquement les valeurs du rapport.

const nf = new Intl.NumberFormat("fr-FR");

export function formatNumber(n: number | null | undefined): string {
  return typeof n === "number" && Number.isFinite(n) ? nf.format(n) : "—";
}

export function reportToMarkdown(report: Report): string {
  const a = report.author;
  const v = report.video;
  const lines: string[] = [];

  lines.push(`# Rapport ViralScan — @${a.uniqueId}`);
  lines.push("");
  lines.push(`- Source : ${report.url}`);
  lines.push(
    `- Analysé le : ${new Date(report.fetchedAt).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" })}`,
  );
  lines.push(`- Type : ${report.kind === "video" ? "vidéo" : "compte"}`);
  lines.push(`- Fiabilité des données : ${report.quality.completeness.level}`);
  lines.push("");

  lines.push("## Compte");
  lines.push(`- Abonnés : ${formatNumber(a.followers)}`);
  lines.push(`- Likes cumulés : ${formatNumber(a.hearts)}`);
  lines.push(`- Vidéos publiées : ${formatNumber(a.videoCount)}`);
  lines.push(`- Likes moyens par vidéo : ${formatNumber(report.account.avgLikesPerVideo)}`);
  lines.push(`- État général : ${report.account.grade}`);
  lines.push("");

  if (v) {
    lines.push("## Vidéo analysée");
    lines.push(`- Score de percée : ${v.score}/100 — ${v.verdict}`);
    lines.push(`- Vues : ${formatNumber(v.views)}`);
    lines.push(`- Likes : ${formatNumber(v.likes)}`);
    lines.push(`- Commentaires : ${formatNumber(v.comments)}`);
    lines.push(`- Partages : ${formatNumber(v.shares)}`);
    lines.push(`- Engagement : ${(v.engagement * 100).toFixed(2)} %`);
    lines.push("");
  }

  lines.push("## Niche et hashtags");
  lines.push(`- Niche détectée : ${report.niche.name} (confiance ${report.niche.confidence}%)`);
  if (report.suggestedHashtags?.length)
    lines.push(`- Hashtags conseillés : ${report.suggestedHashtags.map((t) => `#${t.replace(/^#/, "")}`).join(" ")}`);
  if (report.timing?.best) lines.push(`- Meilleur créneau de publication : ${report.timing.best}`);
  lines.push("");

  if (report.account.insights?.length) {
    lines.push("## Ce qui cloche / ce qui marche");
    for (const i of report.account.insights) lines.push(`- ${i}`);
    lines.push("");
  }

  if (report.tips?.length) {
    lines.push("## Conseils prioritaires");
    for (const t of report.tips) lines.push(`- ${t}`);
    lines.push("");
  }

  lines.push("_Rapport généré par ViralScan à partir des données publiques TikTok._");
  return lines.join("\n");
}
