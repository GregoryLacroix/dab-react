import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import ProductCard from '../components/ui/ProductCard.jsx';
import { ProductSkeleton } from '../components/ui/Loaders.jsx';
import Button from '../components/ui/Button.jsx';
import { api } from '../services/api.js';
import { trackEvent } from '../config/consent.js';
import useSeo from '../services/seo.js';
import { useContent } from '../store/store.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

const BUDGETS = [['u15', '💶'], ['15-30', '💶💶'], ['30-50', '💶💶💶'], ['50+', '🎉']];

// Trouveur de cadeau : /trouver-un-cadeau (anglais : /en/gift-finder) — questions une à une, puis les pièces suggérées
export default function GiftFinder() {
  const { features, giftFinder: gf } = useContent();
  const { t, l, lang } = useI18n();
  const tr = (o, key) => (lang === 'en' && o?.[`${key}En`]) || o?.[key] || '';
  const enabled = !!features?.giftFinder && gf?.questions?.length > 0;
  useSeo({ title: tr(gf, 'title') || t('giftFinder.title'), description: tr(gf, 'intro') || t('gift.teaserText'), path: '/trouver-un-cadeau', noindex: !enabled });

  // Étapes : les questions de l'admin, puis le budget et la personnalisation (si demandés)
  const steps = useMemo(() => [
    ...(gf?.questions ?? []).map((q, i) => ({ kind: 'question', i, label: tr(q, 'label'), answers: q.answers.map((a, j) => ({ value: j, emoji: a.emoji, label: tr(a, 'label') })) })),
    ...(gf?.askBudget ? [{ kind: 'budget', label: t('gift.budgetQ'), answers: BUDGETS.map(([v, emoji]) => ({ value: v, emoji, label: t(`gift.budget.${v}`) })) }] : []),
    ...(gf?.askPersonalized ? [{ kind: 'perso', label: t('gift.persoQ'), answers: [{ value: true, emoji: '✍️', label: t('gift.persoYes') }] }] : []),
  ], [gf, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const [step, setStep] = useState(0);
  const [choices, setChoices] = useState({}); // index d'étape -> valeur choisie (null = peu importe)
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const top = useRef(null);

  const finish = async (all) => {
    setLoading(true);
    setError(false);
    const picks = steps.filter((s) => s.kind === 'question').map((s) => (Number.isInteger(all[steps.indexOf(s)]) ? all[steps.indexOf(s)] : null));
    const budgetStep = steps.findIndex((s) => s.kind === 'budget');
    const persoStep = steps.findIndex((s) => s.kind === 'perso');
    try {
      const res = await api.giftFinder.suggest({ // POST /api/gift-finder
        picks, budget: budgetStep >= 0 ? all[budgetStep] ?? null : null, personalized: persoStep >= 0 && all[persoStep] === true,
      });
      setResult(res);
      trackEvent('gift_finder_result', { results: res.data.length, fallback: res.fallback });
    } catch {
      setError(true);
    }
    setLoading(false);
  };

  const choose = (value) => {
    const next = { ...choices, [step]: value };
    setChoices(next);
    if (step + 1 < steps.length) setStep(step + 1); else { setStep(steps.length); finish(next); }
    top.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  const restart = () => { setChoices({}); setResult(null); setStep(0); setError(false); };

  if (!enabled) {
    return <section className="section container"><h1>{t('giftFinder.title')}</h1><p className="notice">{t('gift.disabled')}</p></section>;
  }

  const current = steps[step];
  const summary = steps.map((s, i) => {
    const a = s.answers.find((x) => x.value === choices[i]);
    return a ? `${a.emoji ? `${a.emoji} ` : ''}${a.label}` : null;
  }).filter(Boolean);

  return (
    <section className="section gift-finder" ref={top}>
      <div className="container">
        <h1>{tr(gf, 'title') || t('giftFinder.title')}</h1>
        {tr(gf, 'intro') && <p className="lead">{tr(gf, 'intro')}</p>}

        {current && (
          <div className="gift-step" key={step}>
            <div className="gift-step__progress" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1}
              aria-label={t('gift.progress', { n: step + 1, total: steps.length })}>
              <span style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
            </div>
            <p className="gift-step__count">{t('gift.progress', { n: step + 1, total: steps.length })}</p>
            <h2>{current.label}</h2>
            <div className="gift-step__answers">
              {current.answers.map((a) => (
                <button type="button" key={String(a.value)} className={`gift-answer${choices[step] === a.value ? ' is-selected' : ''}`} onClick={() => choose(a.value)}>
                  {a.emoji && <span className="gift-answer__emoji" aria-hidden="true">{a.emoji}</span>}
                  <span>{a.label}</span>
                </button>
              ))}
              <button type="button" className="gift-answer gift-answer--any" onClick={() => choose(null)}>
                <span className="gift-answer__emoji" aria-hidden="true">🤷</span>
                <span>{current.kind === 'perso' ? t('gift.persoNo') : t('gift.any')}</span>
              </button>
            </div>
            {step > 0 && <button type="button" className="gift-step__back" onClick={() => setStep(step - 1)}>← {t('gift.back')}</button>}
          </div>
        )}

        {!current && (
          <div className="gift-result" aria-live="polite">
            {summary.length > 0 && <ul className="gift-result__chips" aria-label={t('gift.yourAnswers')}>{summary.map((s) => <li key={s}>{s}</li>)}</ul>}
            {loading && <ProductSkeleton count={3} />}
            {error && <p className="notice notice--error" role="alert">{t('gift.error')} <button type="button" className="link-btn" onClick={() => finish(choices)}>{t('gift.retry')}</button></p>}
            {result && !loading && (
              <>
                <h2>{result.data.length === 0 ? t('gift.noneTitle') : result.fallback ? t('gift.fallbackTitle') : t('gift.resultTitle')}</h2>
                <p>{result.data.length === 0 ? t('gift.noneText') : result.fallback ? t('gift.fallbackText') : t('gift.resultText')}</p>
                {result.data.length > 0 && <div className="product-grid">{result.data.map((p) => <ProductCard key={p.id} product={p} />)}</div>}
                <div className="gift-result__more">
                  <p>{t('gift.moreTitle')}</p>
                  <div className="gift-result__actions">
                    <Link className="btn btn--ghost" to={l('/carte-cadeau')}>🎁 {t('gift.giftCard')}</Link>
                    <Link className="btn btn--ghost" to={l('/contact')}>✍️ {t('gift.custom')}</Link>
                    <Link className="btn btn--ghost" to={l('/produits')}>{t('gift.allProducts')}</Link>
                    <Button variant="primary" onClick={restart}>↻ {t('gift.restart')}</Button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
