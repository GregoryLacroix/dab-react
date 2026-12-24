import { useState } from 'react';
import { Link } from 'react-router-dom';
import Ricochets from '../components/Ricochets.jsx';
import { PageLoader } from '../components/ui/Loaders.jsx';
import { api } from '../services/api.js';
import useQuery from '../services/useQuery.js';
import useSeo from '../services/seo.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../i18n/I18nProvider.jsx';

/** « 2026-12 » → « décembre » / « December » */
export function monthName(month, lang) {
  const [y, m] = String(month).split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, 15)).toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR', { month: 'long', timeZone: 'UTC' });
}

// Défi ricochets du mois : /defi-ricochets (anglais : /en/stone-skipping) — le jeu (lancers calculés par le serveur pour un
// client connecté), mon score, le classement du mois, les gagnants du mois dernier et le règlement
export default function RicochetChallenge() {
  const { t, l, lang, money, date } = useI18n();
  const { user } = useAuth();
  const query = useQuery(() => api.ricochet.info(), [user?.id]);
  const [notice, setNotice] = useState(null);
  const [live, setLive] = useState(null); // dernière réponse d'un lancer compté (score et lancers restants à jour sans attendre)
  const g = query.data;
  const enabled = g?.enabled === true;
  const mine = live ? { ...g?.mine, ...live } : g?.mine;
  const month = g?.month ? monthName(g.month, lang) : '';
  useSeo({ title: t('rc.seoTitle'), description: t('rc.seoDesc'), path: '/defi-ricochets', noindex: !enabled });

  const counted = !!user && enabled && (mine?.throwsLeft ?? 0) > 0;
  const onThrow = counted ? async (power) => {
    try {
      const r = await api.ricochet.throw(power);
      setNotice(null);
      return r;
    } catch (e) {
      setNotice(e.message);
      if (e.status === 409) setLive((x) => ({ ...x, throwsLeft: 0 }));
      return null; // lancer libre, non compté
    }
  } : null;
  const onResult = (skips, info) => {
    if (!info) return;
    setLive({ best: info.best, rank: info.rank, throwsLeft: info.throwsLeft });
    window.setTimeout(() => query.reload?.(), 300); // classement à jour
  };

  return (
    <section className="section">
      <div className="container rc-page">
        <h1>{enabled ? t('rc.title', { month }) : t('rc.titleShort')}</h1>
        {query.loading && !g && <PageLoader />}
        {query.error && <p className="notice notice--error" role="alert">{t('rc.loadError')}</p>}
        {g && !enabled && <p className="notice">{t('rc.disabled')}</p>}
        {enabled && (
          <>
            <p className="lead">{g.winners > 1 ? t('rc.introMany', { winners: g.winners, amount: money(g.amount) }) : t('rc.intro', { amount: money(g.amount) })}</p>
            <p className="note">{t('rc.ends', { date: date(new Date(new Date(g.monthEnds).getTime() - 1000).toISOString()) })}</p>

            <div className="rc-layout">
              <div className="rc-game">
                <p className={`rc-mode ${counted ? 'rc-mode--on' : ''}`} role="status">
                  {!user
                    ? t('rc.modeGuest', {}, [(c) => <Link to={`${l('/connexion')}?retour=${encodeURIComponent('/defi-ricochets')}`}>{c}</Link>])
                    : counted ? t('rc.modeCounted', { count: mine.throwsLeft }) : t('rc.modeDone', { count: g.dailyThrows })}
                </p>
                {notice && <p className="notice" role="alert">{notice}</p>}
                <Ricochets onThrow={onThrow} onResult={onResult} localBest={!user} title={t('rc.gameTitle')} hint={t('rc.gameHint')} />
              </div>

              <aside className="rc-side" aria-label={t('rc.sideLabel')}>
                {user && (
                  <div className="rc-card rc-mine">
                    <h2>{t('rc.myScore')}</h2>
                    <p className="rc-mine__best">{t('rc.best', { count: mine?.best ?? 0 })}</p>
                    <p>{mine?.rank ? t(mine.rank === 1 ? 'rc.rankFirst' : 'rc.rank', { rank: mine.rank, count: Math.max(g.players, mine.rank) }) : t('rc.noRank')}</p>
                  </div>
                )}
                <div className="rc-card">
                  <h2>{t('rc.board', { month })}</h2>
                  {g.leaderboard.length === 0 ? <p>{t('rc.boardEmpty')}</p> : (
                    <ol className="rc-board">
                      {g.leaderboard.map((r) => (
                        <li key={r.rank} className={`${r.me ? 'is-me' : ''} ${r.rank <= g.winners ? 'is-winning' : ''}`}>
                          <span className="rc-board__rank">{r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</span>
                          <span className="rc-board__name">{r.name}{r.me ? ` ${t('rc.you')}` : ''}</span>
                          <span className="rc-board__score">{r.best}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
                {g.lastMonth?.winners?.length > 0 && (
                  <div className="rc-card">
                    <h2>{t('rc.lastWinners', { month: monthName(g.lastMonth.month, lang) })}</h2>
                    <ul className="rc-last">
                      {g.lastMonth.winners.map((w) => <li key={w.rank}>🏆 {w.name} — {t('rc.skips', { count: w.score })}</li>)}
                    </ul>
                  </div>
                )}
              </aside>
            </div>

            <ol className="travel-rules">
              <li><span aria-hidden="true">🎯</span><strong>{t('rc.rule1')}</strong>{t('rc.rule1Text')}</li>
              <li><span aria-hidden="true">🔢</span><strong>{t('rc.rule2')}</strong>{t('rc.rule2Text', { count: g.dailyThrows })}</li>
              <li><span aria-hidden="true">🏆</span><strong>{t('rc.rule3')}</strong>{g.winners > 1 ? t('rc.rule3TextMany', { winners: g.winners, amount: money(g.amount) }) : t('rc.rule3Text', { amount: money(g.amount) })}</li>
              <li><span aria-hidden="true">🔁</span><strong>{t('rc.rule4')}</strong>{t('rc.rule4Text')}</li>
            </ol>

            <details className="hp-terms">
              <summary>{t('rc.termsTitle')}</summary>
              <ol>
                <li>{t('rc.t1')}</li>
                <li>{t('rc.t2', { count: g.dailyThrows })}</li>
                <li>{t('rc.t3')}</li>
                <li>{g.winners > 1 ? t('rc.t4many', { winners: g.winners }) : t('rc.t4')}</li>
                <li>{g.minOrder > 0 ? t('rc.t5min', { amount: money(g.amount), min: money(g.minOrder), days: g.validDays }) : t('rc.t5', { amount: money(g.amount), days: g.validDays })}</li>
                <li>{t('rc.t6')}</li>
                <li>{t('rc.t7')}</li>
                <li>{t('rc.t8')}</li>
              </ol>
            </details>
          </>
        )}
      </div>
    </section>
  );
}
