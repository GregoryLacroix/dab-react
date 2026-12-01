import { useId } from 'react';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Choix du client pour un produit personnalisable : texte à peindre (prénom…) et/ou couleur parmi celles proposées.
// value = { name, color } (color = nom français, enregistré tel quel) ; errors = { name?, color? }
export default function CustomizeFields({ product, value, onChange, errors = {} }) {
  const { t, money, lang } = useI18n();
  const id = useId();
  const surcharge = product.customSurcharge ?? 0;
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });

  return (
    <fieldset className="custom">
      <legend>{t('custom.title')}</legend>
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
      {surcharge > 0 && <p className="note">{t('custom.surcharge', { amount: money(surcharge) })}</p>}
      <p className="note">{t('custom.notice')}</p>
    </fieldset>
  );
}
