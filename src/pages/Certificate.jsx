import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PageLoader } from '../components/ui/Loaders.jsx';
import Button from '../components/ui/Button.jsx';
import NotFound from './NotFound.jsx';
import { api } from '../services/api.js';
import useQuery from '../services/useQuery.js';
import useSeo from '../services/seo.js';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { stepOf } from '../services/progressSteps.js';
import '@fontsource/great-vibes/400.css'; // écriture manuscrite de la signature (police hébergée sur le site, pas d'appel à Google)

// Certificat d'authenticité : /certificat/{code} (anglais : /en/certificate/{code}) — page du QR code de la carte du colis, imprimable
export default function CertificatePage() {
  const { code } = useParams();
  const { t, l, date, lang } = useI18n();
  const query = useQuery(() => api.certificates.get(code), [code]); // GET /api/certificates/{code}
  const c = query.data;
  const [qr, setQr] = useState(null);
  useSeo({ title: c ? t('cert.seoTitle', { piece: c.piece }) : t('cert.title'), path: `/certificat/${code}`, noindex: true });

  useEffect(() => {
    if (!c) return;
    import('qrcode').then(({ default: QRCode }) => QRCode.toDataURL(window.location.href, { width: 240, margin: 1 })).then(setQr, () => {});
  }, [c]);

  if (query.error?.status === 404) return <NotFound />;
  if (!c) return query.error ? <section className="section container"><p className="notice notice--error" role="alert">{t('cert.loadError')}</p></section> : <PageLoader />;

  return (
    <section className="section">
      <div className="container">
        <article className={`certificate${c.revoked ? ' certificate--revoked' : ''}`}>
          <p className="certificate__kicker">{t('cert.title')}</p>
          {c.revoked ? <p className="certificate__seal certificate__seal--off">{t('cert.revoked')}</p> : <p className="certificate__seal">✦ {t('cert.authentic')} ✦</p>}
          <h1>{c.piece}</h1>
          {c.custom && <p className="certificate__custom">{c.custom}</p>}
          {c.image && <img className="certificate__img" src={c.image} alt={c.piece} />}
          <dl className="certificate__facts">
            <div><dt>{t('cert.number')}</dt><dd>{c.number}</dd></div>
            <div><dt>{t('cert.date')}</dt><dd>{date(c.issuedAt)}</dd></div>
            <div><dt>{t('cert.owner')}</dt><dd>{c.owner}</dd></div>
            <div><dt>{t('cert.code')}</dt><dd className="certificate__mono">{c.code}</dd></div>
          </dl>
          {c.technique && <p className="certificate__technique"><strong>{t('cert.technique')}</strong> {c.technique}</p>}
          {c.story && <p className="certificate__story">{c.story}</p>}
          <p className="certificate__statement">{t('cert.statement')}</p>
          <div className="certificate__foot">
            {c.signature && (
              <p className="certificate__signature">
                <span className="certificate__sign">{c.signature}</span>
                <svg className="certificate__swash" viewBox="0 0 160 18" aria-hidden="true"><path d="M4 12 C 40 2, 80 18, 118 8 S 150 4, 156 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
                <small>Les galets d’Ambre</small>
              </p>
            )}
            {qr && <img className="certificate__qr" src={qr} alt={t('cert.qrAlt')} />}
          </div>
        </article>
        {/* Making-of : les photos du carnet de suivi de la commande, de l'esquisse au vernis */}
        {c.makingOf?.length > 0 && (
          <section className="certificate-making" aria-labelledby="making-title">
            <h2 id="making-title">{t('cert.makingTitle')}</h2>
            <p>{t('cert.makingText')}</p>
            <ol className="certificate-making__list">
              {c.makingOf.map((m, i) => {
                const s = stepOf(m.step);
                return (
                  <li key={`${m.image}-${i}`}>
                    <a href={m.image} target="_blank" rel="noreferrer"><img src={m.image} alt={t('cert.makingAlt', { step: s[lang] ?? s.fr })} loading="lazy" /></a>
                    <span className="certificate-making__step">{s.emoji} {s[lang] ?? s.fr}</span>
                    <time dateTime={m.createdAt}>{date(m.createdAt)}</time>
                  </li>
                );
              })}
            </ol>
          </section>
        )}
        <div className="certificate__actions">
          <Button variant="ghost" onClick={() => window.print()}>{t('cert.print')}</Button>
          {c.productId && <Link className="btn btn--ghost" to={l(`/produits/${c.productId}`)}>{t('cert.seePiece')}</Link>}
        </div>
      </div>
    </section>
  );
}
