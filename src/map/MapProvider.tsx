import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import maplibregl, { type Map as MLMap, type MapMouseEvent } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { darkStyle } from './style';
import { CAMPUS_CENTER, CAMPUS_ZOOM } from '../lib/places';
import styles from './Map.module.css';

const MapCtx = createContext<MLMap | null>(null);

export function useMap(): MLMap {
  const m = useContext(MapCtx);
  if (!m) throw new Error('useMap must be used inside <MapProvider>');
  return m;
}

/** Run `fn` once the map style can accept sources/layers. */
export function whenStyleReady(map: MLMap, fn: () => void) {
  // isStyleLoaded() is also false while tiles stream in, so just try, and retry on styledata.
  const attempt = () => {
    try {
      fn();
      return true;
    } catch {
      return false;
    }
  };
  if (attempt()) return;
  const retry = () => {
    if (attempt()) map.off('styledata', retry);
  };
  map.on('styledata', retry);
}

/** Subscribe to clicks on the empty map (marker clicks don't reach here). */
export function useMapClick(handler: ((e: MapMouseEvent) => void) | null) {
  const map = useMap();
  const ref = useRef(handler);
  ref.current = handler;
  const active = !!handler;
  useEffect(() => {
    if (!active) return;
    const fn = (e: MapMouseEvent) => ref.current?.(e);
    map.on('click', fn);
    return () => {
      map.off('click', fn);
    };
  }, [map, active]);
}

/** Show a crosshair cursor while a screen expects map taps. */
export function useMapCursor(cursor: string | null) {
  const map = useMap();
  useEffect(() => {
    if (!cursor) return;
    const c = map.getCanvasContainer();
    c.style.cursor = cursor;
    return () => {
      c.style.cursor = '';
    };
  }, [map, cursor]);
}

export function MapProvider({ children }: { children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MLMap | null>(null);

  useEffect(() => {
    const m = new maplibregl.Map({
      container: el.current!,
      style: darkStyle,
      center: CAMPUS_CENTER,
      zoom: CAMPUS_ZOOM,
      minZoom: 13,
      maxZoom: 19.5,
      bearing: 0,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
    });
    m.touchZoomRotate.disableRotation();
    // Compact attribution, tucked under the top-right bar so floating panels never cover it.
    const attrib = new maplibregl.AttributionControl({ compact: true });
    m.addControl(attrib, 'top-right');
    m.once('load', () => m.getContainer().querySelector('.maplibregl-compact-show')?.classList.remove('maplibregl-compact-show'));
    // Marker glows and rings scale with zoom via this CSS variable.
    const setScale = () => {
      const zs = Math.pow(2, m.getZoom() - CAMPUS_ZOOM);
      el.current?.style.setProperty('--zs', String(Math.max(0.3, Math.min(zs, 3))));
    };
    setScale();
    m.on('zoom', setScale);
    m.getCanvas().setAttribute('aria-label', 'Map of Northeastern University’s Boston campus');
    setMap(m);
    return () => {
      m.remove();
      setMap(null);
    };
  }, []);

  return (
    <>
      <div ref={el} className={styles.map} />
      {map && <MapCtx.Provider value={map}>{children}</MapCtx.Provider>}
    </>
  );
}
