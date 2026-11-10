import type { Session } from "./api";
import { localDay } from "./metrics";
export function seasonBounds(now = Date.now()) {
  const d = new Date(now),
    year = d.getFullYear() - (d.getMonth() < 6 ? 1 : 0);
  return {
    start: new Date(year, 6, 1).getTime(),
    end: new Date(year + 1, 6, 1).getTime(),
    label: `Сезон ${year}/${String(year + 1).slice(2)}`,
  };
}
export function periodActivities(
  sessions: Session[],
  period: string,
  now = Date.now(),
) {
  const bounds = seasonBounds(now),
    year = new Date(now).getFullYear();
  return sessions.filter(
    (s) =>
      s.source !== "demo" &&
      (period === "all" ||
        (period === "season"
          ? s.started_at >= bounds.start && s.started_at < bounds.end
          : new Date(s.started_at).getFullYear() === year)),
  );
}
export function dailyActivity(sessions: Session[]) {
  const days = new Map<string, { distance: number; drop: number | null }>();
  for (const s of sessions) {
    const key = localDay(s.started_at),
      day = days.get(key) ?? { distance: 0, drop: null };
    day.distance += s.analysis.distance;
    if (s.analysis.drop != null) day.drop = (day.drop ?? 0) + s.analysis.drop;
    days.set(key, day);
  }
  return [...days].sort(([a], [b]) => a.localeCompare(b));
}

/** OR filter: a session may contain several kinds; absence of analysis stays unknown. */
export function includesTerrain(
  analysis: Session["analysis"],
  selected: string,
) {
  if (selected === "all") return true;
  return selected
    .split(",")
    .some((type) =>
      type === "piste"
        ? (analysis.terrain?.pisteDistance ?? 0) > 0
        : type === "off_piste"
          ? (analysis.terrain?.offPisteDistance ?? 0) > 0
          : type === "unknown"
            ? !analysis.terrain || analysis.terrain.unknownShare > 0
            : false,
    );
}
