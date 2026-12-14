import { PLACES } from '../lib/places';
import { HtmlMarker } from './HtmlMarker';
import styles from './Map.module.css';

const LABELLED = PLACES.filter((p) => p.label);

/** Letter-spaced landmark labels, drawn as HTML so they match the type system. */
export function PlaceLabels() {
  return (
    <>
      {LABELLED.map((p) => (
        <HtmlMarker key={p.name} lngLat={[p.lng, p.lat]} anchor="bottom-left" zIndex={1}>
          <div className={styles.placeLabel} aria-hidden="true" style={{ transform: 'translate(10px, -14px)' }}>
            {p.label}
          </div>
        </HtmlMarker>
      ))}
    </>
  );
}
