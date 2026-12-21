import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fieldErrors } from '../../services/api.js';
import { printGiftMessageCards } from '../../services/giftMessageCard.js';
import useQuery from '../../services/useQuery.js';
import { setContentCache, useContent } from '../../store/store.js';
import FeatureToggle from '../FeatureToggle.jsx';
import { Btn, Card, ErrorBox, Field, Loading, PageHeader, Pagination, formatDate, inputCls } from '../ui.jsx';

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// Galets messages : activation, réglages (vocal, durée, texte d'invitation), liste des messages et impression des cartes
// Le contenu des messages n'est jamais affiché ici : il est privé entre l'acheteur et le destinataire.
export default function GiftMessagesAdmin() {
  const content = useContent();
  const [page, setPage] = useState(1);
  const list = useQuery(() => api.giftMessages.adminList({ page, perPage: 20 }), [page]); // GET /api/admin/gift-messages
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (content?.giftMessages && !form) setForm({ ...content.giftMessages }); }, [content]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    setBusy(true);
    setErrors({});
    setError(null);
    setNotice(null);
    try {
      setContentCache(await api.content.save({ giftMessages: { ...form, maxSeconds: Number(form.maxSeconds) } }));
      setNotice('Réglages enregistrés.');
    } catch (e) {
      const v = fieldErrors(e);
      setErrors(Object.fromEntries(Object.entries(v).map(([k, m]) => [k.replace(/^giftMessages\./, ''), m])));
      if (!Object.keys(v).length) setError(e);
    }
    setBusy(false);
  };

  const print = async (messages) => {
    setError(null);
    try { await printGiftMessageCards(messages); } catch (e) { setError(e); }
  };

  const rows = list.data?.data ?? [];
  const toPrepare = rows.filter((m) => !m.shippedAt);

  return (
    <>
      <PageHeader title="Galets messages">
        {toPrepare.length > 0 && <Btn onClick={() => print(toPrepare)}>{toPrepare.length > 1 ? `Imprimer les ${toPrepare.length} cartes à préparer` : 'Imprimer la carte à préparer'}</Btn>}
      </PageHeader>
      <FeatureToggle feature="giftMessages" label="Proposer le galet message" onChanged={() => list.reload()}>
        Activé : après le paiement, l’acheteur peut écrire un message ou enregistrer un vocal pour la personne qui recevra le galet (lien sur la page de confirmation,
        dans l’e-mail et dans « Mon compte »). Vous glissez dans le colis la carte avec son QR code ; en la scannant, le destinataire découvre le message et peut dire merci.
        Désactivé : plus de nouveaux messages, mais les cartes déjà envoyées fonctionnent toujours.
      </FeatureToggle>

      {form && (
        <Card className="mb-6 grid gap-4 p-5 sm:grid-cols-2">
          <label className="flex items-center gap-3 text-sm font-medium sm:col-span-2">
            <input type="checkbox" className="h-4 w-4" checked={form.voice} onChange={(e) => setForm({ ...form, voice: e.target.checked })} />
            Proposer les messages vocaux (enregistrés depuis le téléphone ou l’ordinateur)
          </label>
          <Field label="Durée maximale d’un vocal" error={errors.maxSeconds}>
            <select className={inputCls} value={form.maxSeconds} disabled={!form.voice} onChange={(e) => setForm({ ...form, maxSeconds: Number(e.target.value) })}>
              {[30, 60, 90, 120].map((s) => <option key={s} value={s}>{s} secondes</option>)}
            </select>
          </Field>
          <div className="hidden sm:block" />
          <Field label="Texte d’invitation" hint="Affiché en haut de la page où l’acheteur écrit son message. Vide : texte par défaut." error={errors.intro}>
            <textarea className={inputCls} rows={3} maxLength={400} value={form.intro} onChange={(e) => setForm({ ...form, intro: e.target.value })} />
          </Field>
          <Field label="Texte d’invitation (anglais)" error={errors.introEn}>
            <textarea className={inputCls} rows={3} maxLength={400} value={form.introEn} onChange={(e) => setForm({ ...form, introEn: e.target.value })} />
          </Field>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <Btn loading={busy} onClick={save}>Enregistrer</Btn>
            {notice && <p className="text-sm text-emerald-800" role="status">{notice}</p>}
          </div>
        </Card>
      )}
      {error && <div className="mb-4"><ErrorBox error={error} /></div>}

      <h2 className="mb-1 mt-8 text-lg font-semibold">Messages</h2>
      <p className="mb-3 text-sm text-black/70">Le contenu des messages reste privé : vous voyez seulement s’il y a un texte ou un vocal, pour préparer la carte.</p>
      {list.error && <ErrorBox error={list.error} onRetry={list.reload} />}
      {list.loading && !list.data && <Loading />}
      {list.data && rows.length === 0 && <p className="text-sm text-black/70">Aucun message pour le moment.</p>}
      {rows.length > 0 && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[46rem] text-sm">
            <thead className="text-left text-black/70">
              <tr className="border-b border-sand-200">
                <th className="px-3 py-2 font-medium">Commande</th>
                <th className="px-3 py-2 font-medium">Pour</th>
                <th className="px-3 py-2 font-medium">Contenu</th>
                <th className="px-3 py-2 font-medium">Modifié le</th>
                <th className="px-3 py-2 font-medium">Colis</th>
                <th className="px-3 py-2 font-medium">Ouvert</th>
                <th className="px-3 py-2"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id} className="border-b border-sand-100 align-top last:border-0">
                  <td className="px-3 py-2">
                    <Link to={`/admin/commandes?q=${encodeURIComponent(m.reference)}`} className="font-medium underline">{m.reference}</Link>
                    <span className="block text-black/70">{m.customer}</span>
                  </td>
                  <td className="px-3 py-2">{m.toName ?? <span className="text-black/50">—</span>}</td>
                  <td className="px-3 py-2">
                    {m.hasText && <span className="mr-2" title="Message écrit">✍️ texte</span>}
                    {m.hasAudio && <span title="Message vocal">🎙️ {m.audioSeconds ? clock(m.audioSeconds) : 'vocal'}</span>}
                  </td>
                  <td className="px-3 py-2">{formatDate(m.updatedAt)}</td>
                  <td className="px-3 py-2">{m.shippedAt ? `expédié le ${formatDate(m.shippedAt)}` : <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">à préparer</span>}</td>
                  <td className="px-3 py-2">
                    {m.openedAt ? <>le {formatDate(m.openedAt)}{m.openCount > 1 && <span className="text-black/70"> ({m.openCount} fois)</span>}</> : <span className="text-black/50">pas encore</span>}
                    {m.thanksCount > 0 && <span className="block">💛 {m.thanksCount} merci{m.thanksCount > 1 ? 's' : ''}</span>}
                  </td>
                  <td className="px-3 py-2 text-right"><Btn variant="ghost" onClick={() => print([m])}>Carte</Btn></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {list.data?.meta.pageCount > 1 && (
        <div className="mt-4"><Pagination page={list.data.meta.page} pageCount={list.data.meta.pageCount} size={list.data.meta.perPage} total={list.data.meta.total} onPage={setPage} onSize={() => setPage(1)} /></div>
      )}
    </>
  );
}
