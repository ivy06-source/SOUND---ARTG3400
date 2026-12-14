import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import maplibregl, { type PositionAnchor } from 'maplibre-gl';
import { useMap } from './MapProvider';

interface Props {
  lngLat: [number, number];
  children?: ReactNode;
  className?: string;
  anchor?: PositionAnchor;
  zIndex?: number;
}

/** A MapLibre DOM marker whose contents are React children. */
export function HtmlMarker({ lngLat, children, className, anchor = 'center', zIndex }: Props) {
  const map = useMap();
  const [el] = useState(() => document.createElement('div'));
  const marker = useRef<maplibregl.Marker | null>(null);

  useEffect(() => {
    const m = new maplibregl.Marker({ element: el, anchor }).setLngLat(lngLat).addTo(map);
    marker.current = m;
    return () => {
      m.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, el, anchor]);

  useEffect(() => {
    marker.current?.setLngLat(lngLat);
  }, [lngLat[0], lngLat[1]]);

  useEffect(() => {
    // maplibre owns className on el; keep ours alongside its own.
    const extra = (className ?? '').split(' ').filter(Boolean);
    el.classList.add(...extra);
    return () => el.classList.remove(...extra);
  }, [el, className]);

  useEffect(() => {
    el.style.zIndex = zIndex == null ? '' : String(zIndex);
  }, [el, zIndex]);

  return createPortal(children, el);
}
