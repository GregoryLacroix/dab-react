import { useId } from 'react';

// as="input" (défaut) | "textarea" | "select" (les <option> sont passés en enfants) ; hint : petite aide sous le champ
export default function FormField({ label, error, hint, as: Tag = 'input', children, ...props }) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Tag id={id} aria-invalid={!!error} aria-describedby={describedBy} {...props}>{children}</Tag>
      {hint && <p className="field__hint" id={`${id}-hint`}>{hint}</p>}
      {error && <p className="field__error" id={`${id}-error`} role="alert">{error}</p>}
    </div>
  );
}
