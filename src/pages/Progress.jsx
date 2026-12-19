import { useParams } from 'react-router-dom';
import { PageLoader } from '../components/ui/Loaders.jsx';
import NotFound from './NotFound.jsx';
import { api } from '../services/api.js';
import { PROGRESS_STEPS, stepOf } from '../services/progressSteps.js';
import useQuery from '../services/useQuery.js';
import useSeo from '../services/seo.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Carnet de suivi : /carnet/{token} (anglais : /en/progress/{token}) — la création du client, étape par étape
export default function ProgressPage() {
  const { token } = useParams();
  const { t, lang, date } = useI18n();
  const query = useQuery(() => api.progress.get(token), [token]); // GET /api/progress/{token}
  const book = query.data;
  useSeo({ title: book ? t('progress.seoTitle', { title: book.title }) : t('progress.title'), path: `/carnet/${token}`, noindex: true });

  if (query.error?.status === 404) return <NotFound />;
  if (!book) return query.error ? <section className="section container"><p className="notice notice--error" role="alert">{t('progress.loadError')}</p></section> : <PageLoader />;

  const done = new Set(book.entries.map((e) => e.step));
  const entries = [...book.entries].reverse(); // la dernière nouvelle en premier

  return (
    <section className="section progress-book">
      <div className="container">
        <p className="progress-book__kicker">📖 {t('progress.title')}</p>
        <h1>{book.title}</h1>
        <p className="progress-book__ref">{t('progress.ref', { ref: book.reference, date: date(book.updatedAt) })}</p>

        <ol className="progress-steps" aria-label={t('progress.stepsLabel')}>
          {PROGRESS_STEPS.filter((s) => s.key !== 'note').map((s) => (
            <li key={s.key} className={done.has(s.key) ? 'is-done' : ''}>
              <span className="progress-steps__dot" aria-hidden="true">{s.emoji}</span>
              <span>{s[lang] ?? s.fr}</span>
              <span className="sr-only">{done.has(s.key) ? t('progress.done') : t('progress.todo')}</span>
            </li>
          ))}
        </ol>

        <ol className="progress-timeline">
          {entries.map((e, i) => {
            const s = stepOf(e.step);
            return (
              <li key={e.id} className={`progress-entry${i === 0 ? ' progress-entry--latest' : ''}`}>
                <span className="progress-entry__dot" aria-hidden="true">{s.emoji}</span>
                <div className="progress-entry__body">
                  <p className="progress-entry__head">
                    <strong>{s[lang] ?? s.fr}</strong>
                    <time dateTime={e.createdAt}>{date(e.createdAt)}</time>
                    {i === 0 && <span className="progress-entry__new">{t('progress.latest')}</span>}
                  </p>
                  {e.image && (
                    <a href={e.image} target="_blank" rel="noreferrer" className="progress-entry__photo">
                      <img src={e.image} alt={t('progress.photoAlt', { step: s[lang] ?? s.fr })} loading={i < 2 ? 'eager' : 'lazy'} />
                    </a>
                  )}
                  {e.message && <p className="progress-entry__msg">{e.message}</p>}
                </div>
              </li>
            );
          })}
        </ol>
        <p className="progress-book__foot">{t('progress.foot')}</p>
      </div>
    </section>
  );
}
