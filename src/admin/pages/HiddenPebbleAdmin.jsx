import { useEffect, useState } from 'react';
import { api } from '../../services/api.js';
import { setContentCache, useContent } from '../../store/store.js';
import useQuery from '../../services/useQuery.js';
import useUnsavedChanges from '../useUnsavedChanges.js';
import { Btn, Card, ErrorBox, Loading, PageHeader, euro, formatDate, inputCls } from '../ui.jsx';

const DEFAULT = { winners: 5, amount: 5, minOrder: 25, validDays: 30, page: 'auto' };
export const PAGE_LABELS = { home: 'Accueil', shop: 'Boutique', product: 'Une fiche produit', faq: 'FAQ', contact: 'Contact', giftCard: 'Carte cadeau', gallery: 'Réalisations',
  workshops: 'Ateliers', about: 'À propos', blog: 'Blog', agenda: 'Agenda', customerPhotos: 'Vos galets chez vous', travelers: 'Galets voyageurs' };
const PATHS = { home: '/', shop: '/produits', faq: '/faq', contact: '/contact', giftCard: '/carte-cadeau', gallery: '/realisations', workshops: '/ateliers',
  about: '/a-propos', blog: '/blog', agenda: '/agenda', customerPhotos: '/vos-galets', travelers: '/galets-voyageurs' };

// Galet caché : réglages (gagnants, bon, minimum, validité, page imposée), cachette de la semaine et gagnants
export default function HiddenPebbleAdmin() {
  const content = useContent();
  const q = useQuery(() => api.hiddenPebble.admin(), []);
  const saved = () => [!!content.features?.hiddenPebble, { ...DEFAULT, ...(content.hiddenPebble ?? {}) }];
  const [on, setOn] = useState(saved()[0]);
  const [v, setV] = useState(saved()[1]);
  const [baseline, setBaseline] = useState(() => JSON.stringify(saved()));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState('');
  const [resent, setResent] = useState({}); // « semaine-rang » → { busy } ou { ok, text }
  const dirty = JSON.stringify([on, v]) !== baseline;
  const savedKey = JSON.stringify(saved());
  useEffect(() => {
    if (!dirty && savedKey !== baseline) { const [o, s] = JSON.parse(savedKey); setOn(o); setV(s); setBaseline(savedKey); }
  }, [savedKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const patch = (k, value) => setV((x) => ({ ...x, [k]: value }));

  const save = async () => {
    setSaving(true); setError(null); setDone('');
    const clean = { winners: Math.round(Number(v.winners)) || 1, amount: Number(v.amount) || 0, minOrder: Number(v.minOrder) || 0, validDays: Math.round(Number(v.validDays)) || 30, page: v.page };
    try {
      setContentCache(await api.content.save({ features: { ...content.features, hiddenPebble: on }, hiddenPebble: clean })); // PUT /api/content
      setV(clean); setBaseline(JSON.stringify([on, clean]));
      setDone(on ? 'Enregistré : le galet est caché sur le site.' : 'Jeu désactivé : le galet n’apparaît plus.');
      q.reload?.();
    } catch (e) { setError(e); }
    setSaving(false);
  };
  useUnsavedChanges(dirty, () => { if (!saving) save(); });

  const resend = async (f) => {
    const key = `${f.week}-${f.rank}`;
    setResent((r) => ({ ...r, [key]: { busy: true } }));
    try {
      const res = await api.hiddenPebble.resend(f.week, f.rank);
      setResent((r) => ({ ...r, [key]: res.sent
        ? { ok: true, text: `E-mail envoyé à ${res.email}. S’il n’arrive pas d’ici quelques minutes, regardez les onglets Promotions et Spam.` }
        : { ok: false, text: `Envoi refusé par le serveur d’e-mail${res.error ? ` : ${res.error}` : '.'}` } }));
    } catch (e) {
      setResent((r) => ({ ...r, [key]: { ok: false, text: e.message } }));
    }
  };

  const cur = q.data?.current;
  const curPath = cur ? (cur.page === 'product' ? `/produits/${cur.productId}` : PATHS[cur.page]) : null;
  const pages = q.data?.pages ?? Object.keys(PAGE_LABELS);

  return (
    <>
      <PageHeader title="Galet caché">
        <Btn loading={saving} disabled={!dirty} onClick={save}>Enregistrer</Btn>
      </PageHeader>
      <p className="mb-2 max-w-3xl text-sm text-black/80">Chaque semaine (du lundi au dimanche), un mini galet peint se cache sur une page du site. Les premiers clients connectés qui cliquent dessus reçoivent un bon d’achat à usage unique, affiché à l’écran et envoyé par e-mail. Un indice est donné sur la page « Le galet caché ».</p>
      <p className="mb-4 min-h-[1.25rem] text-sm font-medium" role="status">
        {dirty ? <span className="text-amber-800">● Modifications non enregistrées (Ctrl + S)</span> : <span className="text-emerald-800">{done}</span>}
      </p>
      {error && <div className="mb-4"><ErrorBox error={error} /></div>}

      <div className="grid max-w-4xl gap-5 [&>*]:min-w-0">
        <Card className="grid gap-4 p-4 sm:p-5">
          <label className="flex cursor-pointer items-center gap-3 font-semibold">
            <input type="checkbox" className="h-5 w-5" checked={on} onChange={(e) => setOn(e.target.checked)} /> Activer le jeu du galet caché
          </label>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="grid gap-1 text-sm font-medium">Gagnants par semaine
              <input type="number" min={1} max={50} className={inputCls} value={v.winners} onChange={(e) => patch('winners', e.target.value)} />
            </label>
            <label className="grid gap-1 text-sm font-medium">Bon d’achat (€)
              <input type="number" min={1} max={50} step="0.5" className={inputCls} value={v.amount} onChange={(e) => patch('amount', e.target.value)} />
            </label>
            <label className="grid gap-1 text-sm font-medium">Dès (€ d’articles)
              <input type="number" min={0} max={500} className={inputCls} value={v.minOrder} onChange={(e) => patch('minOrder', e.target.value)} />
            </label>
            <label className="grid gap-1 text-sm font-medium">Valable (jours)
              <input type="number" min={7} max={365} className={inputCls} value={v.validDays} onChange={(e) => patch('validDays', e.target.value)} />
            </label>
          </div>
          <label className="grid gap-1 text-sm font-medium sm:max-w-sm">Cachette
            <select className={inputCls} value={v.page} onChange={(e) => patch('page', e.target.value)}>
              <option value="auto">Tirée au sort chaque semaine (conseillé)</option>
              {pages.map((p) => <option key={p} value={p}>Toujours : {PAGE_LABELS[p] ?? p}</option>)}
            </select>
          </label>
          <p className="text-sm text-black/70">Budget maximal : {euro((Number(v.winners) || 0) * (Number(v.amount) || 0))} par semaine, seulement si tous les bons sont utilisés.</p>
        </Card>

        <Card className="grid gap-2 p-4 sm:p-5 text-sm">
          <h2 className="text-lg font-semibold">Cette semaine</h2>
          {q.loading && !q.data && <Loading />}
          {q.error && <ErrorBox error={q.error} />}
          {cur && (
            <>
              <p>Cachette : <strong>{PAGE_LABELS[cur.page] ?? cur.page}{cur.productName ? ` — ${cur.productName}` : ''}</strong>
                {curPath && <> · <a href={curPath} target="_blank" rel="noopener" className="underline">Voir la cachette ↗</a></>}</p>
              <p className="text-black/70">Bons restants : <strong>{cur.remaining}</strong> sur {q.data.settings.winners} · nouvelle cachette le {formatDate(cur.weekEnds)}</p>
              {!q.data.enabled && <p className="text-amber-800">Le jeu est désactivé : le galet n’apparaît pas sur le site.</p>}
              <p className="text-black/60">Astuce : sur la page, le galet est à environ {Math.round(cur.x)} % de la largeur et {Math.round(cur.y)} % de la hauteur de la zone de contenu.</p>
            </>
          )}
        </Card>

        <Card className="p-4 sm:p-5">
          <h2 className="mb-3 text-lg font-semibold">Gagnants</h2>
          {q.data && q.data.finds.length === 0 && <p className="text-sm text-black/70">Personne n’a encore trouvé le galet.</p>}
          <ul className="divide-y divide-sand-200 text-sm">
            {q.data?.finds.map((f) => (
              <li key={`${f.week}-${f.rank}`} className="grid gap-1 py-2.5 sm:grid-cols-[9.5rem_1fr_auto] sm:items-center sm:gap-4">
                <span className="text-black/60">{f.week.replace('-W', ' · sem. ')} · n° {f.rank}</span>
                <span className="min-w-0"><strong>{f.name}</strong> <span className="break-all text-black/60">{f.email}</span>
                  <span className="block text-xs text-black/60">{formatDate(f.foundAt)} · {PAGE_LABELS[f.page] ?? f.page}</span></span>
                <span className="flex items-center gap-2"><code className="rounded bg-sand-100 px-2 py-0.5">{f.code}</code>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${f.used ? 'bg-emerald-100 text-emerald-900' : 'bg-sand-200 text-black/70'}`}>{f.used ? 'Utilisé' : 'Pas encore utilisé'}</span></span>
                <span className="sm:col-span-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Btn variant="ghost" className="!px-3 !py-1 text-xs" loading={resent[`${f.week}-${f.rank}`]?.busy} onClick={() => resend(f)}>Renvoyer l’e-mail</Btn>
                  {resent[`${f.week}-${f.rank}`]?.text && (
                    <span role="status" className={`text-xs ${resent[`${f.week}-${f.rank}`].ok ? 'text-emerald-800' : 'text-red-700'}`}>{resent[`${f.week}-${f.rank}`].text}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
