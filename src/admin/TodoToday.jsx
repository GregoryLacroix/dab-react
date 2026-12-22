import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import useQuery from '../services/useQuery.js';
import { Card, ErrorBox } from './ui.jsx';

// Couleur de chaque niveau : urgent (rétractation, commande qui attend depuis 3 jours), à faire, pour info
const TONE = {
  urgent: ['border-red-300 bg-red-50', 'bg-red-700 text-white', 'Urgent'],
  todo: ['border-sand-200 bg-white', 'bg-black text-white', null],
  info: ['border-sand-200 bg-sand-50', 'bg-sand-200 text-black', 'Pour info'],
};
const GREETING = () => { const h = new Date().getHours(); return h < 5 ? 'Bonne nuit' : h < 18 ? 'Bonjour' : 'Bonsoir'; };

// Tableau de bord : « À faire aujourd'hui » (GET /api/admin/todo) — chaque ligne mène à la bonne page
export default function TodoToday({ name }) {
  const { data, error, loading, reload } = useQuery(() => api.todo(), []);
  const items = data?.items ?? [];
  const tasks = items.filter((i) => i.tone !== 'info');
  const today = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-bold text-black">À faire aujourd’hui</h2>
        <p className="text-sm text-black/70">{GREETING()}{name ? ` ${name}` : ''}, nous sommes {today}.</p>
      </div>
      {error && <div className="mt-3"><ErrorBox error={error} onRetry={reload} /></div>}
      {loading && !data && <p className="mt-3 text-sm text-black/70" role="status">Chargement…</p>}
      {data && tasks.length === 0 && (
        <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">🎉 Tout est à jour : rien n’attend d’action de votre part.</p>
      )}
      {items.length > 0 && (
        <ul className="mt-4 grid gap-2">
          {items.map((it) => {
            const [box, pill, tag] = TONE[it.tone] ?? TONE.todo;
            return (
              <li key={it.id}>
                <Link to={it.to} className={`group flex items-center gap-3 rounded-xl border px-4 py-3 transition hover:border-black hover:shadow-sm ${box}`}>
                  <span className="text-2xl" aria-hidden="true">{it.emoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-black">
                      {it.title}
                      {tag && <span className={`ml-2 rounded-full px-2 py-0.5 align-middle text-[0.7rem] font-bold uppercase tracking-wide ${pill}`}>{tag}</span>}
                    </span>
                    {it.detail && <span className="block text-sm text-black/70">{it.detail}</span>}
                  </span>
                  <span className="text-sm font-semibold text-black/60 group-hover:text-black" aria-hidden="true">→</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
