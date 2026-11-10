import { Route } from "lucide-react";
import type { Point } from "../../../shared/track";
export function ActivityThumb({ points = [] }: { points?: Point[] }) {
  const valid = points.filter(
    (p) => Number.isFinite(p.lat) && Number.isFinite(p.lon),
  );
  if (valid.length < 2)
    return <Route size={30} aria-label="Нет геометрии миниатюры" />;
  const xs = valid.map((p) => p.lon),
    ys = valid.map((p) => p.lat),
    x = Math.min(...xs),
    y = Math.min(...ys),
    span = Math.max(Math.max(...xs) - x, Math.max(...ys) - y, 0.000001);
  const paths: string[] = [];
  let path = "";
  valid.forEach((p) => {
    if (p.breakBefore && path) {
      paths.push(path);
      path = "";
    }
    path += `${path ? "L" : "M"}${5 + ((p.lon - x) / span) * 40},${45 - ((p.lat - y) / span) * 40} `;
  });
  if (path) paths.push(path);
  return (
    <svg
      viewBox="0 0 50 50"
      className="activity-thumb"
      role="img"
      aria-label="Миниатюра сохранённого GPS-маршрута"
    >
      {paths.map((p, i) => (
        <path
          key={i}
          d={p}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}
