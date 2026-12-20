import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Carte des galets voyageurs : Leaflet + fonds OpenStreetMap, chargés seulement quand une carte est affichée.
// journeys = [{ id, name, color?, points: [{ lat, lng, label }], next?: { lat, lng, label } }] : chaque voyage est une ligne, chaque étape un point ;
// next = prochaine étape annoncée (pointillés clairs et rond vide).
const LEAFLET_JS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
const LEAFLET_CSS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
const COLORS = ['#b5651d', '#2f7d6d', '#7a4fa3', '#c0392b', '#2c6fbb', '#8a6d1d'];

let loading = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  loading ??= new Promise((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = LEAFLET_CSS;
    document.head.appendChild(css);
    const js = document.createElement('script');
    js.src = LEAFLET_JS;
    js.async = true;
    js.onload = () => resolve(window.L);
    js.onerror = () => { loading = null; reject(new Error('leaflet')); };
    document.head.appendChild(js);
  });
  return loading;
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export default function TravelMap({ journeys, height = 380 }) {
  const { t } = useI18n();
  const box = useRef(null);
  const map = useRef(null);
  const [failed, setFailed] = useState(false);
  const withPoints = journeys.filter((j) => j.points.length > 0);

  useEffect(() => {
    if (!withPoints.length) return undefined;
    let stop = false;
    loadLeaflet().then((L) => {
      if (stop || !box.current) return;
      map.current?.remove();
      const m = L.map(box.current, { scrollWheelZoom: false });
      map.current = m;
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m);
      const all = [];
      withPoints.forEach((j, n) => {
        const color = j.color ?? COLORS[n % COLORS.length];
        const latlngs = j.points.map((p) => [p.lat, p.lng]);
        all.push(...latlngs);
        if (latlngs.length > 1) L.polyline(latlngs, { color, weight: 3, opacity: .8, dashArray: '6 6' }).addTo(m);
        if (j.next?.lat != null && latlngs.length > 0) {
          const nxt = [j.next.lat, j.next.lng];
          all.push(nxt);
          L.polyline([latlngs[latlngs.length - 1], nxt], { color, weight: 2, opacity: .55, dashArray: '2 8' }).addTo(m);
          L.circleMarker(nxt, { radius: 7, color, fillColor: '#fff', fillOpacity: 1, weight: 2, dashArray: '3 3' })
            .addTo(m).bindPopup(`<strong>${esc(j.name)}</strong><br>${esc(j.next.label)}`);
        }
        j.points.forEach((p, k) => {
          L.circleMarker([p.lat, p.lng], { radius: k === j.points.length - 1 ? 8 : 5, color, fillColor: color, fillOpacity: k === j.points.length - 1 ? 1 : .6, weight: 2 })
            .addTo(m).bindPopup(`<strong>${esc(j.name)}</strong><br>${esc(p.label)}`);
        });
      });
      if (all.length === 1) m.setView(all[0], 11);
      else m.fitBounds(all, { padding: [30, 30], maxZoom: 12 });
    }, () => { if (!stop) setFailed(true); });
    return () => { stop = true; };
  }, [JSON.stringify(withPoints)]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { map.current?.remove(); map.current = null; }, []);

  if (!withPoints.length) return null;
  if (failed) return <p className="note">{t('travel.mapFailed')}</p>;
  return <div ref={box} className="travel-map" style={{ height }} role="img" aria-label={t('travel.mapLabel')} />;
}
