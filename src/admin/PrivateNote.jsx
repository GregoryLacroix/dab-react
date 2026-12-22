import { useEffect, useId, useState } from 'react';
import { Btn, inputCls } from './ui.jsx';

/**
 * Note privée du back-office (jamais montrée au client) : affichée en post-it, modifiable sur place.
 * @param onSave (texte) => Promise : enregistre ; une note vide est supprimée
 */
export default function PrivateNote({ label, placeholder, value, onSave, compact = false }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const id = useId();
  useEffect(() => { if (!editing) setText(value ?? ''); }, [value, editing]);

  const save = async () => {
    setBusy(true); setError(null);
    try { await onSave(text.trim()); setEditing(false); } catch (e) { setError(e.violations?.note ?? e.message); }
    setBusy(false);
  };

  if (!editing) {
    return value ? (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
        <p className="text-xs font-semibold text-amber-900">🗒️ {label}</p>
        <p className="mt-1 whitespace-pre-line">{value}</p>
        <button type="button" className="mt-1 text-xs font-medium underline" onClick={() => setEditing(true)}>Modifier</button>
      </div>
    ) : (
      <button type="button" className={`rounded-lg border border-dashed border-sand-400 px-3 text-left text-sm text-black/70 hover:border-black hover:text-black ${compact ? 'py-1.5' : 'py-2'}`}
        onClick={() => setEditing(true)}>🗒️ {label} : ajouter</button>
    );
  }
  return (
    <div className="grid gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
      <label className="text-xs font-semibold text-amber-900" htmlFor={id}>🗒️ {label} <span className="font-normal">(visible de vous seule)</span></label>
      <textarea id={id} className={inputCls} rows={3} maxLength={2000} placeholder={placeholder} value={text} autoFocus
        onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') save(); }} />
      {error && <p className="text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Btn loading={busy} onClick={save}>{text.trim() || !value ? 'Enregistrer' : 'Supprimer la note'}</Btn>
        <Btn variant="ghost" disabled={busy} onClick={() => { setText(value ?? ''); setEditing(false); setError(null); }}>Annuler</Btn>
      </div>
    </div>
  );
}
