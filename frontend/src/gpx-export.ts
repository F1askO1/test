import type { Point } from "../../shared/track";
/** Export source coordinates and gap boundaries; never synthesize missing altitude. */
export function exportGpx(input: Point[], name: string) {
  const escape = (s: string) =>
    s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const segments: string[] = [];
  let points: string[] = [];
  for (const p of input) {
    if (p.breakBefore && points.length) {
      segments.push(`<trkseg>${points.join("")}</trkseg>`);
      points = [];
    }
    points.push(
      `<trkpt lat="${p.lat}" lon="${p.lon}">${p.alt == null ? "" : `<ele>${p.alt}</ele>`}<time>${new Date(p.t).toISOString()}</time></trkpt>`,
    );
  }
  if (points.length) segments.push(`<trkseg>${points.join("")}</trkseg>`);
  return `<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="SlopeMate" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${escape(name)}</name>${segments.join("")}</trk></gpx>`;
}
