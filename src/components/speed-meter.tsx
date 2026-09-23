import { useEffect, useState } from "react";

type Stats = { load: number | null; click: number | null; memory: number | null; fps: number | null };

function rate(v: number | null, good: number, ok: number) {
  if (v === null) return { label: "—", cls: "text-muted-foreground" };
  if (v <= good) return { label: "Rapide", cls: "text-primary" };
  if (v <= ok) return { label: "Correct", cls: "text-foreground" };
  return { label: "Lent", cls: "text-destructive" };
}

/** Indicateur de vitesse en direct : chargement, réaction aux clics, fluidité, mémoire. */
export function SpeedMeter() {
  const [s, setS] = useState<Stats>({ load: null, click: null, memory: null, fps: null });

  useEffect(() => {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (nav) setS((p) => ({ ...p, load: Math.round(nav.domContentLoadedEventEnd) }));

    let obs: PerformanceObserver | undefined;
    try {
      obs = new PerformanceObserver((list) => {
        const max = Math.max(...list.getEntries().map((e) => e.duration));
        setS((p) => ({ ...p, click: Math.round(max) }));
      });
      obs.observe({ type: "event", buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
    } catch { /* non supporté */ }

    let frames = 0, last = performance.now(), raf = 0;
    const loop = (t: number) => {
      frames++;
      if (t - last >= 1000) {
        const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
        setS((p) => ({ ...p, fps: frames, memory: mem ? Math.round(mem.usedJSHeapSize / 1048576) : null }));
        frames = 0; last = t;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { obs?.disconnect(); cancelAnimationFrame(raf); };
  }, []);

  const rows = [
    { name: "Chargement de la page", value: s.load !== null ? `${(s.load / 1000).toFixed(2)} s` : "—", r: rate(s.load, 2500, 4000) },
    { name: "Réaction aux clics", value: s.click !== null ? `${s.click} ms` : "clique quelque part", r: rate(s.click, 200, 500) },
    { name: "Fluidité", value: s.fps !== null ? `${s.fps} images/s` : "—", r: rate(s.fps === null ? null : 60 - s.fps, 15, 30) },
    { name: "Mémoire utilisée", value: s.memory !== null ? `${s.memory} Mo` : "non disponible", r: rate(s.memory, 150, 300) },
  ];

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {rows.map((row) => (
        <div key={row.name} className="rounded-xl border border-border/60 bg-card/40 px-4 py-3">
          <p className="text-xs text-muted-foreground">{row.name}</p>
          <p className="text-lg font-bold">{row.value}</p>
          <p className={`text-xs font-semibold ${row.r.cls}`}>{row.r.label}</p>
        </div>
      ))}
    </div>
  );
}
