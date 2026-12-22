import { Link } from 'react-router-dom';
import { fillTemplate, useReplyTemplates } from './replyTemplates.js';

/**
 * Menu « Réponse toute faite… » : choisir une réponse la remplit avec le prénom (et le produit) puis la passe à onPick.
 * @param {'messages'|'reviews'|'photos'} kind
 */
export default function ReplyPicker({ kind, vars, onPick, className = '' }) {
  const list = useReplyTemplates(kind);
  if (!list) return null;
  if (list.length === 0) {
    return <Link to="/admin/reponses" className={`text-sm underline ${className}`}>Créer des réponses toutes faites</Link>;
  }
  return (
    <select aria-label="Insérer une réponse toute faite" value="" className={`min-h-[2.5rem] max-w-full rounded-lg border border-sand-300 bg-white px-3 py-1.5 text-sm ${className}`}
      onChange={(e) => { const t = list.find((x) => String(x.id) === e.target.value); if (t) onPick(fillTemplate(t.body, vars)); }}>
      <option value="">💬 Réponse toute faite…</option>
      {list.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
    </select>
  );
}
