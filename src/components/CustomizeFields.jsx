import { useId } from 'react';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { useContent } from '../store/store.js';

// Choix du client pour un produit personnalisable : texte à peindre (prénom…) et/ou couleur parmi celles proposées.
// value = { name, color } (color = nom français, enregistré tel quel) ; errors = { name?, color? }
export default function CustomizeFields({ product, value, onChange, errors = {} }) {
  const { t, money, lang } = useI18n();
  const { mystery } = useContent();
  const id = useId();
  const surcharge = product.customSurcharge ?? 0;
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });

  return (
    <fieldset className="custom">
      <legend>{product.mystery ? t('mystery.title') : t('custom.title')}</legend>
      {product.mystery && (
        <>
          <p className="mystery-intro">🎁 {(lang === 'en' && mystery?.introEn) || mystery?.intro}</p>
          <div className="field">
            <span className="field__label" id={`${id}-theme`}>{t('mystery.themeLabel')}</span>
            <div className="mystery-themes" role="radiogroup" aria-labelledby={`${id}-theme`}>
              {(mystery?.themes ?? []).map((th) => (
                <label key={th.label} className={`mystery-theme${value.theme === th.label ? ' is-selected' : ''}`}>
                  <input type="radio" name={`${id}-theme`} className="sr-only" value={th.label} checked={value.theme === th.label}
                    onChange={() => onChange({ ...value, theme: th.label })} />
                  {th.emoji && <span aria-hidden="true">{th.emoji}</span>} {(lang === 'en' && th.labelEn) || th.label}
                </label>
              ))}
            </div>
            {errors.theme && <p className="field__error" role="alert">{errors.theme}</p>}
          </div>
          {mystery?.askNote && (
            <div className="field">
              <label htmlFor={`${id}-note`}>{t('mystery.noteLabel')}</label>
              <input id={`${id}-note`} type="text" maxLength={150} value={value.note ?? ''} onChange={set('note')} placeholder={t('mystery.notePlaceholder')} />
            </div>
          )}
        </>
      )}
      {product.customName && (
        <div className="field">
          <label htmlFor={`${id}-name`}>{t('custom.nameLabel')}</label>
          <input id={`${id}-name`} type="text" maxLength={30} value={value.name} onChange={set('name')} aria-invalid={!!errors.name} placeholder={t('custom.namePlaceholder')} />
          {errors.name && <p className="field__error" role="alert">{errors.name}</p>}
        </div>
      )}
      {product.customColors?.length > 0 && (
        <div className="field">
          <label htmlFor={`${id}-color`}>{t('custom.colorLabel')}</label>
          <select id={`${id}-color`} value={value.color} onChange={set('color')} aria-invalid={!!errors.color}>
            <option value="">{t('custom.colorChoose')}</option>
            {product.customColors.map((c) => <option key={c.fr} value={c.fr}>{lang === 'en' ? c.en : c.fr}</option>)}
          </select>
          {errors.color && <p className="field__error" role="alert">{errors.color}</p>}
        </div>
      )}
      {surcharge > 0 && (product.customName || product.customColors?.length > 0) && <p className="note">{t('custom.surcharge', { amount: money(surcharge) })}</p>}
      <p className="note">{product.mystery ? t('mystery.notice') : t('custom.notice')}</p>
    </fieldset>
  );
}
