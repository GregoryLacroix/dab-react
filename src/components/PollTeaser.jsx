import { useEffect, useState } from 'react';
import Button from './ui/Button.jsx';
import PollOptions, { usePollTiming } from './PollOptions.jsx';
import { api } from '../services/api.js';
import { voterKey } from '../services/voter.js';
import { useContent } from '../store/store.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Accueil : encadré « Choisissez le prochain galet ! » (vote en cours ou résultat récent), rien sinon
export default function PollTeaser() {
  const { t, l, pick } = useI18n();
  const { features } = useContent();
  const timing = usePollTiming();
  const [poll, setPoll] = useState(null);

  useEffect(() => {
    if (!features?.polls) return undefined;
    let alive = true;
    api.polls.overview(voterKey()).then((r) => { if (alive) setPoll(r.poll); }, () => {});
    return () => { alive = false; };
  }, [features?.polls]);

  if (!features?.polls || !poll || poll.state === 'upcoming') return null;
  const done = poll.state === 'closed' || poll.myVote;

  return (
    <section className="section poll-teaser">
      <div className="container">
        <div className="poll-teaser__card">
          <div className="poll-teaser__text">
            <p className="poll-page__kicker">{t('poll.kicker')}</p>
            <h2>{poll.state === 'open' ? t('poll.teaserTitle') : pick({ fr: poll.title, en: poll.titleEn || poll.title })}</h2>
            {poll.state === 'open' && <p>{pick({ fr: poll.title, en: poll.titleEn || poll.title })}</p>}
            <p className="poll-page__timing">{timing(poll)}</p>
            <Button to={l('/vote')}>{done ? t('poll.teaserResults') : t('poll.teaserBtn')}</Button>
          </div>
          <PollOptions poll={poll} compact />
        </div>
      </div>
    </section>
  );
}
