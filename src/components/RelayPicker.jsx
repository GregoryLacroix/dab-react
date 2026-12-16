import { useEffect, useId, useRef, useState } from 'react';
import Button from './ui/Button.jsx';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Carte des points relais Mondial Relay (widget officiel « Parcelshop Picker », qui a besoin de jQuery).
// Le code enseigne vient du back-office (Frais de port) : « BDTEST  » = code de test public de Mondial Relay.
const JQUERY = 'https://code.jquery.com/jquery-3.7.1.min.js';
const WIDGET = 'https://widget.mondialrelay.com/parcelshop-picker/jquery.plugin.mondialrelay.parcelshoppicker.min.js';

const loaded = {};
function loadScript(src) {
  loaded[src] ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = resolve;
    s.onerror = () => { delete loaded[src]; reject(new Error(src)); };
    document.head.appendChild(s);
  });
  return loaded[src];
}

/** Point relais choisi -> { id, name, address, postalCode, city, country } (format attendu par l'API) */
const fromWidget = (d, country) => ({
  id: String(d.ID ?? '').trim(),
  name: String(d.Nom ?? '').trim(),
  address: [d.Adresse1, d.Adresse2].map((x) => String(x ?? '').trim()).filter(Boolean).join(' '),
  postalCode: String(d.CP ?? '').trim(),
  city: String(d.Ville ?? '').trim(),
  country: String(d.Pays ?? country).trim().toUpperCase(),
});

export default function RelayPicker({ brand, country, value, onChange, error }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState('idle'); // idle | loading | ready | failed
  const zone = useRef(null);
  const targetId = `mr-target-${useId().replace(/:/g, '')}`;

  useEffect(() => {
    if (!open) return undefined;
    let stop = false;
    setState('loading');
    (async () => {
      try {
        await loadScript(JQUERY);
        await loadScript(WIDGET);
        if (stop || !zone.current) return;
        const pick = (d) => { onChange(fromWidget(d, country)); setOpen(false); };
        window.jQuery(zone.current).MR_ParcelShopPicker({
          Target: `#${targetId}`, Brand: brand, Country: country, PostCode: '', ColLivMod: '24R', NbResults: '7',
          Responsive: true, ShowResultsOnMap: true, OnParcelShopSelected: pick,
        });
        setState('ready');
      } catch {
        if (!stop) setState('failed');
      }
    })();
    return () => { stop = true; };
  }, [open, brand, country]); // eslint-disable-line react-hooks/exhaustive-deps

  // Échap ferme la fenêtre
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="relay">
      {value ? (
        <div className="relay__chosen">
          <p><strong>{value.name}</strong><br />{value.address}<br />{value.postalCode} {value.city}</p>
          <button type="button" className="link-btn" onClick={() => setOpen(true)}>{t('relay.change')}</button>
        </div>
      ) : (
        <Button variant="ghost" onClick={() => setOpen(true)}>{t('relay.choose')}</Button>
      )}
      {error && <p className="field__error" role="alert">{error}</p>}

      {open && (
        <div className="relay__overlay" onClick={() => setOpen(false)}>
          <div className="relay__dialog" role="dialog" aria-modal="true" aria-label={t('relay.title')} onClick={(e) => e.stopPropagation()}>
            <div className="relay__head">
              <h2>{t('relay.title')}</h2>
              <button type="button" className="relay__close" onClick={() => setOpen(false)} aria-label={t('relay.close')}>×</button>
            </div>
            {state === 'loading' && <p className="note">{t('relay.loading')}</p>}
            {state === 'failed' && <p className="notice notice--error" role="alert">{t('relay.failed')}</p>}
            <div ref={zone} className="relay__widget" />
            <input type="hidden" id={targetId} />
          </div>
        </div>
      )}
    </div>
  );
}
