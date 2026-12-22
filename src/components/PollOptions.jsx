import { useI18n } from '../i18n/I18nProvider.jsx';

// Les esquisses d'un vote : boutons pour voter, puis barres de résultats (pourcentages, gagnant, « Votre choix »)
export default function PollOptions({ poll, onVote, busy = false, compact = false }) {
  const { t, pick } = useI18n();
  const canVote = poll.state === 'open' && !poll.myVote && onVote;
  const label = (o) => pick({ fr: o.label, en: o.labelEn || o.label });

  return (
    <ul className={`poll-options${compact ? ' poll-options--compact' : ''}`}>
      {poll.options.map((o) => {
        const mine = poll.myVote === o.id;
        const body = (
          <>
            <span className="poll-option__img"><img src={o.image} alt="" loading="lazy" /></span>
            <span className="poll-option__label">{label(o)}</span>
            {o.percent !== null && o.percent !== undefined && (
              <span className="poll-option__result">
                <span className="poll-option__bar" aria-hidden="true"><span style={{ width: `${o.percent}%` }} /></span>
                <span className="poll-option__pct">{o.percent} %</span>
              </span>
            )}
            {(mine || o.winner) && (
              <span className="poll-option__tags">
                {o.winner && <span className="poll-tag poll-tag--win">🏆 {t('poll.winner')}</span>}
                {mine && <span className="poll-tag">✓ {t('poll.yourVote')}</span>}
              </span>
            )}
          </>
        );
        return (
          <li key={o.id} className={`poll-option${mine ? ' is-mine' : ''}${o.winner ? ' is-winner' : ''}`}>
            {canVote
              ? <button type="button" className="poll-option__btn" disabled={busy} onClick={() => onVote(o.id)} aria-label={t('poll.voteFor', { label: label(o) })}>{body}</button>
              : <div className="poll-option__btn is-static">{body}</div>}
          </li>
        );
      })}
    </ul>
  );
}

/** « Plus que 3 jours pour voter », « Vote terminé le… » */
export function usePollTiming() {
  const { t, date } = useI18n();
  return (poll) => {
    if (poll.state === 'upcoming') return t('poll.startsOn', { date: date(poll.startsAt) });
    if (poll.state === 'closed') return t('poll.closedOn', { date: date(poll.endsAt) });
    const days = Math.ceil((new Date(poll.endsAt) - Date.now()) / 86400000);
    if (days <= 1) return new Date(poll.endsAt).toDateString() === new Date().toDateString() ? t('poll.endsToday') : t('poll.endsIn', { count: 1 });
    return days <= 7 ? t('poll.endsIn', { count: days }) : t('poll.endsOn', { date: date(poll.endsAt) });
  };
}
