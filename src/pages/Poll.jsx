import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/ui/Button.jsx';
import FormField from '../components/ui/FormField.jsx';
import { PageLoader } from '../components/ui/Loaders.jsx';
import PollOptions, { usePollTiming } from '../components/PollOptions.jsx';
import NotFound from './NotFound.jsx';
import { api, fieldErrors } from '../services/api.js';
import useSeo from '../services/seo.js';
import { voterKey } from '../services/voter.js';
import { useContent } from '../store/store.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Vote du prochain motif : /vote (anglais : /en/vote) — esquisses, résultats après le vote, gagnant, votes passés
export default function PollPage() {
  const { t, l, pick, date } = useI18n();
  const { features } = useContent();
  const timing = usePollTiming();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [voteError, setVoteError] = useState('');
  const [justVoted, setJustVoted] = useState(false);
  useSeo({ title: t('poll.seo'), path: '/vote', description: t('poll.notifyText') });

  useEffect(() => {
    let alive = true;
    api.polls.overview(voterKey()).then((r) => { if (alive) setData(r); }, (e) => { if (alive) setError(e); });
    return () => { alive = false; };
  }, []);

  if (features && features.polls === false) return <NotFound />;
  if (error) return <section className="section container"><p className="notice notice--error" role="alert">{t('poll.loadError')}</p></section>;
  if (!data) return <PageLoader />;

  const poll = data.poll;
  const vote = async (option) => {
    setBusy(true);
    setVoteError('');
    try {
      const res = await api.polls.vote(poll.id, { option, voter: voterKey() });
      setData({ ...data, poll: res });
      setJustVoted(true);
    } catch (e) { setVoteError(fieldErrors(e).option ?? e.message); }
    setBusy(false);
  };
  const winner = poll?.state === 'closed' ? poll.options.find((o) => o.winner) : null;
  const optLabel = (o) => pick({ fr: o.label, en: o.labelEn || o.label });

  return (
    <section className="section poll-page">
      <div className="container">
        <p className="poll-page__kicker">{t('poll.kicker')}</p>
        {!poll && <><h1>{t('poll.seo')}</h1><p>{t('poll.none')}</p></>}
        {poll && (
          <>
            <h1>{pick({ fr: poll.title, en: poll.titleEn || poll.title })}</h1>
            {(poll.intro || poll.introEn) && <p className="poll-page__intro">{pick({ fr: poll.intro, en: poll.introEn || poll.intro })}</p>}
            <p className="poll-page__timing">
              {timing(poll)}
              {poll.total !== null && <> · {t('poll.total', { count: poll.total })}</>}
            </p>
            {poll.state === 'open' && !poll.myVote && <p className="poll-page__hint">{t('poll.choose')}</p>}

            <PollOptions poll={poll} onVote={vote} busy={busy} />
            {voteError && <p className="notice notice--error" role="alert">{voteError}</p>}
            {justVoted && <p className="notice poll-page__ok" role="status">{t('poll.thanks')}</p>}
            {poll.state === 'open' && !poll.myVote && <p className="poll-page__hidden">{t('poll.hidden')}</p>}

            {winner && (
              <div className="poll-page__winner">
                <p><strong>{t('poll.winnerIs', { label: optLabel(winner), percent: winner.percent })}</strong></p>
                {poll.product
                  ? <p>{t('poll.onSale')} <Link to={l(`/produits/${poll.product.id}`)}>{t('poll.see', { name: poll.product.name })}</Link></p>
                  : <p>{t('poll.soon')}</p>}
              </div>
            )}

            {poll.myVote && !poll.product && <Notify pollId={poll.id} />}
            <p className="poll-page__privacy">{t('poll.privacy')}</p>
          </>
        )}

        {data.history.length > 0 && (
          <div className="poll-history">
            <h2>{t('poll.history')}</h2>
            <ul>
              {data.history.map((p) => {
                const w = p.options.find((o) => o.winner);
                if (!w) return null;
                return (
                  <li key={p.id} className="poll-history__item">
                    <img src={w.image} alt="" loading="lazy" />
                    <span>
                      <strong>{optLabel(w)}</strong>
                      <small>{t('poll.historyItem', { title: pick({ fr: p.title, en: p.titleEn || p.title }), date: date(p.endsAt) })}</small>
                      {p.product && <Link to={l(`/produits/${p.product.id}`)}>{t('poll.see', { name: p.product.name })}</Link>}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {!poll && data.history.length === 0 && <Button to={l('/produits')}>{t('gm.shop')}</Button>}
      </div>
    </section>
  );
}

// « Prévenez-moi quand il sera en vente » : un seul e-mail, adresse effacée ensuite
function Notify({ pollId }) {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  if (done) return <p className="notice poll-page__ok" role="status">{t('poll.notified')}</p>;
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try { await api.polls.subscribe(pollId, { voter: voterKey(), email, consent }); setDone(true); } catch (err) {
      const v = fieldErrors(err);
      setErrors(Object.keys(v).length ? v : { form: err.message });
    }
    setBusy(false);
  };
  return (
    <form className="poll-notify" onSubmit={submit} noValidate>
      <h2>{t('poll.notifyTitle')}</h2>
      <p>{t('poll.notifyText')}</p>
      <FormField type="email" label={t('poll.email')} autoComplete="email" value={email} error={errors.email} onChange={(e) => setEmail(e.target.value)} />
      <label className="poll-notify__consent">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>{t('poll.consent')}</span>
      </label>
      {errors.consent && <p className="field__error" role="alert">{errors.consent}</p>}
      {errors.form && <p className="notice notice--error" role="alert">{errors.form}</p>}
      <Button type="submit" loading={busy}>{t('poll.notifyBtn')}</Button>
    </form>
  );
}
