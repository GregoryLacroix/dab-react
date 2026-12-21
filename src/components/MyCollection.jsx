import { Link } from 'react-router-dom';
import Button from './ui/Button.jsx';
import { api } from '../services/api.js';
import useQuery from '../services/useQuery.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Mesure de chaque badge à objectif chiffré (pour l'indice « Plus que 2 galets »)
const COUNTED = { first: 'pebbles', collector: 'pebbles', bigCollector: 'pebbles', loyal: 'orders' };

// « Mon compte » → « Ma collection » : badges de collectionneur et vitrine des galets achetés (GET /api/auth/me/collection)
export default function MyCollection() {
  const { t, l, date, money, lang } = useI18n();
  const query = useQuery(() => api.account.collection(), []);
  const data = query.data;
  const monthYear = (iso) => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'fr-FR', { month: 'long', year: 'numeric' }).format(new Date(iso));

  if (query.error) return <div className="account__card"><p className="notice notice--error" role="alert">{t('collection.loadError')}</p></div>;
  if (!data) return <div className="account__card"><p role="status">{t('collection.loading')}</p></div>;
  if (!data.enabled) return null;

  const earned = data.badges.filter((b) => b.earned).length;

  return (
    <>
      <div className="account__card collection">
        <h2>{t('collection.title')}</h2>
        {data.pebbles > 0
          ? <p className="collection__summary">{t('collection.summary', { count: data.pebbles, since: monthYear(data.since) })}</p>
          : (
            <div className="collection__empty">
              <p><strong>{t('collection.emptyTitle')}</strong></p>
              <p>{t('collection.emptyText')}</p>
              <Button to={l('/produits')}>{t('collection.shop')}</Button>
            </div>
          )}

        <h3 className="collection__h">{t('collection.badgesTitle')} <span>{t('collection.badgesCount', { n: earned, total: data.badges.length })}</span></h3>
        <ul className="cbadges">
          {data.badges.map((b) => {
            const left = b.target - b.current;
            return (
              <li key={b.id} className={`cbadge${b.earned ? ' is-earned' : ''}${b.new ? ' is-new' : ''}`}>
                <span className="cbadge__emoji" aria-hidden="true">{b.emoji}</span>
                <span className="cbadge__body">
                  <span className="cbadge__name">
                    {t(`collection.badge.${b.id}.name`)}
                    {b.new && <span className="cbadge__new">{t('collection.new')}</span>}
                  </span>
                  <span className="cbadge__desc">{t(`collection.badge.${b.id}.desc`)}</span>
                  {b.earned && <span className="cbadge__date">{t('collection.earnedOn', { date: date(b.earnedAt) })}</span>}
                  {!b.earned && b.target > 1 && (
                    <span className="cbadge__progress">
                      <span className="cbadge__bar" role="progressbar" aria-valuemin={0} aria-valuemax={b.target} aria-valuenow={b.current}
                        aria-label={t(`collection.badge.${b.id}.name`)}><span style={{ width: `${(b.current / b.target) * 100}%` }} /></span>
                      <span>{t('collection.progress', { current: b.current, target: b.target })}{COUNTED[b.id] && left > 0 && ` · ${t(`collection.left_${COUNTED[b.id]}`, { count: left })}`}</span>
                    </span>
                  )}
                  {b.reward?.promised > 0 && <span className="cbadge__reward">{t('collection.promised', { amount: money(b.reward.promised) })}</span>}
                  {b.reward?.code && (
                    <span className="cbadge__voucher">
                      {b.reward.balance > 0 ? (
                        <>
                          <strong>{t('collection.reward', { code: b.reward.code })}</strong>
                          <span>{t('collection.rewardBalance', { balance: money(b.reward.balance), amount: money(b.reward.amount), date: date(b.reward.expiresAt) })}</span>
                        </>
                      ) : t('collection.rewardUsed', { amount: money(b.reward.amount) })}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      {data.items.length > 0 && (
        <div className="account__card">
          <h2>{t('collection.showcaseTitle')}</h2>
          <ul className="showcase">
            {data.items.map((it, i) => (
              <li key={`${it.order}-${i}`} className="showcase__item">
                <div className="showcase__img">
                  {it.image ? <img src={it.image} alt="" loading={i < 6 ? 'eager' : 'lazy'} /> : <span aria-label={t('collection.noPhoto')}>🪨</span>}
                  {it.qty > 1 && <span className="showcase__qty">{t('collection.qty', { qty: it.qty })}</span>}
                </div>
                <p className="showcase__name">
                  {it.productId ? <Link to={l(`/produits/${it.productId}`)}>{it.name}</Link> : it.name}
                </p>
                {it.custom && <p className="showcase__custom">{it.custom}</p>}
                <p className="showcase__meta">{t('collection.boughtOn', { date: date(it.date), order: it.order })}</p>
                {(it.certificates.length > 0 || it.progress) && (
                  <p className="showcase__links">
                    {it.certificates.map((c) => <Link key={c.code} to={l(`/certificat/${c.code}`)}>📜 {t('collection.certificate', { number: c.number })}</Link>)}
                    {it.progress && <Link to={l(`/carnet/${it.progress}`)}>📖 {t('collection.progressBook')}</Link>}
                  </p>
                )}
              </li>
            ))}
          </ul>
          <p className="note">{t('collection.private')}</p>
        </div>
      )}
    </>
  );
}
