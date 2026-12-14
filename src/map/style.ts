import type { StyleSpecification } from 'maplibre-gl';

const ROAD_MAJOR = ['motorway', 'trunk', 'primary', 'secondary'];
const ROAD_MID = ['tertiary', 'minor'];

/** Custom dark style on OpenFreeMap (OpenMapTiles schema) vector tiles. No POIs. */
export const darkStyle: StyleSpecification = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
  },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#0C0D0C' } },
    { id: 'landuse', type: 'fill', source: 'omt', 'source-layer': 'landuse', paint: { 'fill-color': '#0F110F' } },
    {
      id: 'park',
      type: 'fill',
      source: 'omt',
      'source-layer': 'park',
      paint: { 'fill-color': '#0F1711', 'fill-opacity': 0.9 },
    },
    {
      id: 'landcover',
      type: 'fill',
      source: 'omt',
      'source-layer': 'landcover',
      filter: ['in', ['get', 'class'], ['literal', ['grass', 'wood', 'farmland', 'wetland']]],
      paint: { 'fill-color': '#0F1711', 'fill-opacity': 0.8 },
    },
    { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': '#0E2A36' } },
    {
      id: 'waterway',
      type: 'line',
      source: 'omt',
      'source-layer': 'waterway',
      paint: { 'line-color': '#0E2A36', 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 1, 18, 6] },
    },
    {
      id: 'paths',
      type: 'line',
      source: 'omt',
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['path', 'track', 'service']]],
      paint: {
        'line-color': '#1A1D1A',
        'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 14, 0.5, 19, 5],
      },
    },
    {
      id: 'rail',
      type: 'line',
      source: 'omt',
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['rail', 'transit']]],
      paint: { 'line-color': '#252925', 'line-width': 1.5, 'line-dasharray': [3, 3] },
    },
    {
      id: 'roads-mid',
      type: 'line',
      source: 'omt',
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ROAD_MID]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#1E211E',
        'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 13, 1, 19, 22],
      },
    },
    {
      id: 'roads-major',
      type: 'line',
      source: 'omt',
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ROAD_MAJOR]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#232723',
        'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 13, 2, 19, 36],
      },
    },
    {
      id: 'buildings',
      type: 'fill',
      source: 'omt',
      'source-layer': 'building',
      paint: {
        'fill-color': '#191B19',
        'fill-outline-color': '#262926',
        'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0.4, 16, 1],
      },
    },
    {
      id: 'road-labels',
      type: 'symbol',
      source: 'omt',
      'source-layer': 'transportation_name',
      filter: ['in', ['get', 'class'], ['literal', ['primary', 'secondary', 'tertiary']]],
      layout: {
        'symbol-placement': 'line',
        'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
        'text-font': ['Noto Sans Regular'],
        'text-size': 11,
        'text-transform': 'uppercase',
        'text-letter-spacing': 0.28,
      },
      paint: { 'text-color': '#7D837D' },
    },
  ],
};
