import type { AlertEvidence } from "@/lib/alerts";

function fmt(n: number) {
  return n.toLocaleString("fr-FR");
}

export function AlertEvidenceList({
  evidence,
  tags,
}: {
  evidence?: AlertEvidence[] | undefined;
  tags?: string[] | undefined;
}) {
  if (!evidence || evidence.length === 0) return null;
  return (
    <div className="mt-3 rounded-xl border border-border/60 bg-background/40 p-3">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        Posts déclencheurs probables
      </p>
      <ul className="mt-2 space-y-2">
        {evidence.map((e) => (
          <li key={e.id} className="flex gap-3">
            {e.cover ? (
              <img
                src={e.cover}
                alt={e.desc ? e.desc.slice(0, 60) : "Miniature de la vidéo TikTok"}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={(ev) => {
                  const img = ev.currentTarget;
                  img.style.display = "none";
                  img.insertAdjacentHTML(
                    "afterend",
                    '<div class="h-16 w-10 shrink-0 rounded-md bg-secondary"></div>',
                  );
                }}
                className="h-16 w-10 shrink-0 rounded-md bg-secondary object-cover"
              />
            ) : (
              <div className="h-16 w-10 shrink-0 rounded-md bg-secondary" />
            )}
            <div className="min-w-0">
              <p className="truncate text-xs font-medium">
                {e.desc || `Vidéo ${e.id.slice(-6)}`}
                {e.isNew && (
                  <span className="ml-2 rounded-full border border-primary/40 px-1.5 py-0.5 text-[10px] text-primary">
                    nouveau
                  </span>
                )}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {fmt(e.views)} vues · {fmt(e.likes)} J&apos;aime · {e.engagement}% engagement
                {e.share > 0 && ` · ${e.share}% du mouvement`}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground/90">{e.why}</p>
              {e.hashtags.length > 0 && (
                <p className="mt-0.5 truncate text-[11px] text-primary">
                  {e.hashtags.slice(0, 5).join(" ")}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
      {tags && tags.length > 0 && (
        <p className="mt-2 text-[11px] text-muted-foreground">
          Hashtags en cause : <span className="text-primary">{tags.join(" ")}</span>
        </p>
      )}
    </div>
  );
}
