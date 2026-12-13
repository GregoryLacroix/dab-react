import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fieldErrors } from '../../services/api.js';
import { useI18n } from '../../i18n/I18nProvider.jsx';

// Inscription à la newsletter (pied de page). Double confirmation : l'API envoie un e-mail avec un lien à ouvrir.
export default function NewsletterForm() {
  const { t, l } = useI18n();
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState(''); // champ piège : invisible, doit rester vide
  const [state, setState] = useState({ busy: false, done: '', error: '' });

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, done: '', error: '' });
    try {
      const res = await api.newsletter.subscribe(email.trim(), website);
      setState({ busy: false, done: res?.message ?? '', error: '' });
      setEmail('');
    } catch (err) {
      setState({ busy: false, done: '', error: fieldErrors(err).email ?? err.message });
    }
  };

  return (
    <div className="footer__news">
      <h2>{t('newsletter.title')}</h2>
      <p>{t('newsletter.lead')}</p>
      {state.done ? (
        <p className="footer__news-ok" role="status">{state.done}</p>
      ) : (
        <form onSubmit={submit} noValidate>
          <label className="sr-only" htmlFor="nl-email">{t('newsletter.email')}</label>
          <input id="nl-email" type="email" autoComplete="email" placeholder={t('newsletter.email')} value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!state.error} />
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }} />
          <button type="submit" className="btn btn--primary" disabled={state.busy}>{state.busy ? t('newsletter.sending') : t('newsletter.submit')}</button>
          {/* Erreur juste sous le champ (dans le formulaire) */}
          {state.error && <p className="field__error" role="alert">{state.error}</p>}
        </form>
      )}
      <p className="note">{t('newsletter.legal', {}, [(c) => <Link to={l('/politique-de-confidentialite')}>{c}</Link>])}</p>
    </div>
  );
}
