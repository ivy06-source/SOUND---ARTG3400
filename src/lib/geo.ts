export type LngLat = [number, number];
export interface LatLng {
  lat: number;
  lng: number;
}

const R = 6371008.8;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in metres. */
export function haversine(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const ll = (p: LngLat): LatLng => ({ lng: p[0], lat: p[1] });

/** Local equirectangular projection (metres) — accurate enough at campus scale. */
function toXY(p: LngLat, ref: LngLat): [number, number] {
  const k = Math.cos(rad(ref[1]));
  return [rad(p[0] - ref[0]) * R * k, rad(p[1] - ref[1]) * R];
}

export function cumulativeLengths(line: LngLat[]): number[] {
  const out = [0];
  for (let i = 1; i < line.length; i++) out.push(out[i - 1] + haversine(ll(line[i - 1]), ll(line[i])));
  return out;
}

/** Distance from a point to a polyline, and how far along the line its projection falls. */
export function projectOnLine(pt: LngLat, line: LngLat[], cum = cumulativeLengths(line)) {
  let best = { dist: Infinity, along: 0 };
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = toXY(line[i - 1], pt);
    const [bx, by] = toXY(line[i], pt);
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2));
    const px = ax + t * dx;
    const py = ay + t * dy;
    const dist = Math.hypot(px, py);
    if (dist < best.dist) best = { dist, along: cum[i - 1] + t * (cum[i] - cum[i - 1]) };
  }
  if (line.length === 1) best = { dist: haversine(ll(pt), ll(line[0])), along: 0 };
  return best;
}

export function pointAlong(line: LngLat[], d: number, cum = cumulativeLengths(line)): LngLat {
  if (d <= 0) return line[0];
  const total = cum[cum.length - 1];
  if (d >= total) return line[line.length - 1];
  let i = 1;
  while (cum[i] < d) i++;
  const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
  const a = line[i - 1];
  const b = line[i];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** The part of the line from its start up to distance d. */
export function sliceLine(line: LngLat[], d: number, cum = cumulativeLengths(line)): LngLat[] {
  if (d <= 0) return [line[0], line[0]];
  const out: LngLat[] = [line[0]];
  for (let i = 1; i < line.length; i++) {
    if (cum[i] < d) out.push(line[i]);
    else break;
  }
  out.push(pointAlong(line, d, cum));
  return out;
}
