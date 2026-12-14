import { haversine } from './geo';

export interface Place {
  name: string;
  lat: number;
  lng: number;
  /** Map label text; omitted places are only used for "nearest place" lookups. */
  label?: string;
}

/** Named spots around Northeastern's Boston campus. */
export const PLACES: Place[] = [
  { name: 'Snell Library', lat: 42.33835, lng: -71.08795, label: 'Snell Library' },
  { name: 'Curry Student Center', lat: 42.33912, lng: -71.08742 },
  { name: 'Afterhours', lat: 42.33898, lng: -71.08716 },
  { name: 'Ell Hall', lat: 42.33968, lng: -71.08803 },
  { name: 'Centennial Common', lat: 42.33765, lng: -71.08985, label: 'Centennial\nCommon' },
  { name: 'Krentzman Quad', lat: 42.33922, lng: -71.08882, label: 'Krentzman\nQuad' },
  { name: 'ISEC', lat: 42.33772, lng: -71.08695, label: 'ISEC' },
  { name: 'ISEC bridge', lat: 42.33712, lng: -71.08772 },
  { name: 'Matthews Arena', lat: 42.34118, lng: -71.08485, label: 'Matthews\nArena' },
  { name: 'Forsyth St', lat: 42.33925, lng: -71.09055 },
  { name: 'Huntington Ave Green Line stop', lat: 42.34015, lng: -71.08885 },
  { name: 'Ruggles Station', lat: 42.33655, lng: -71.08905, label: 'Ruggles' },
  { name: 'Columbus Ave', lat: 42.33615, lng: -71.08665 },
  { name: 'Back Bay Fens', lat: 42.34165, lng: -71.09385, label: 'Back Bay\nFens' },
  { name: 'West Village', lat: 42.33745, lng: -71.09235 },
  { name: 'Marino Recreation Center', lat: 42.34025, lng: -71.09045 },
  { name: 'Richards Hall', lat: 42.33985, lng: -71.08905 },
  { name: 'Shillman Hall', lat: 42.33745, lng: -71.09005 },
];

export function nearestPlace(lat: number, lng: number): { name: string; distance: number } {
  let best = { name: 'Northeastern campus', distance: Infinity };
  for (const p of PLACES) {
    const d = haversine({ lat, lng }, p);
    if (d < best.distance) best = { name: p.name, distance: d };
  }
  if (best.distance > 450) return { name: 'Northeastern campus', distance: best.distance };
  return best;
}

export const CAMPUS_CENTER: [number, number] = [-71.0892, 42.3398];
export const CAMPUS_ZOOM = 16.5;
