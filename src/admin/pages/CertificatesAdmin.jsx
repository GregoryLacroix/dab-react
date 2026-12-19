import { useEffect, useState } from 'react';
import { api, fieldErrors } from '../../services/api.js';
import useQuery from '../../services/useQuery.js';
import { setContentCache, useContent } from '../../store/store.js';
import { useDebounced } from '../usePaged.js';
import { printCertificateCards, certificateUrl } from '../../services/certificateCard.js';
import FeatureToggle from '../FeatureToggle.jsx';
import '@fontsource/great-vibes/400.css'; // aperçu de la signature manuscrite
import { Btn, Card, ErrorBox, Field, Loading, PageHeader, Pagination, inputCls } from '../ui.jsx';

const when = (iso) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'Europe/Paris' }).format(new Date(iso));

// Certificats d'authenticité : activation, réglages, création pour une commande, liste, modification, cartes à imprimer
export default function CertificatesAdmin() {
  const content = useContent();
  const [q, setQ] = useState('');
  const search = useDebounced(q);
  const [page, setPage] = useState(1);
  const query = useQuery(() => api.certificates.adminList({ q: search || undefined, page, perPage: 30 }), [search, page]); // GET /api/admin/certificates
  const [settings, setSettings] = useState(null);
  const [orderRef, setOrderRef] = useState('');
  const [editing, setEditing] = useState(null);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const list = query.data?.data ?? [];
  const meta = query.data?.meta;

  useEffect(() => { if (query.data && !settings) setSettings(query.data.settings); }, [query.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveSettings = async () => {
    setBusy('settings');
    setErrors({});
    try {
      setContentCache(await api.content.save({ certificate: settings })); // PUT /api/content
      setMessage('Réglages enregistrés : ils s’appliquent aux prochains certificats.');
    } catch (err) {
      const v = fieldErrors(err);
      setErrors(Object.fromEntries(Object.entries(v).map(([k, m]) => [k.replace(/^certificate\./, ''), m])));
      if (!Object.keys(v).length) setError(err);
    }
    setBusy(null);
  };

  const issue = async (e) => {
    e.preventDefault();
    setBusy('issue');
    setErrors({});
    setError(null);
    try {
      const res = await api.certificates.issue(orderRef.trim()); // POST /api/admin/certificates/issue
      setMessage(`${res.data.length} certificat(s) pour la commande ${orderRef.trim().toUpperCase()}.`);
      setOrderRef('');
      query.reload();
    } catch (err) {
      const v = fieldErrors(err);
      if (Object.keys(v).length) setErrors(v); else setError(err);
    }
    setBusy(null);
  };

  const print = async (certs) => { try { await printCertificateCards(certs, content.certificate?.signature ?? ''); } catch (err) { setError(err); } };

  return (
    <>
      {editing && <EditForm cert={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setMessage('Certificat enregistré.'); query.reload(); }} />}
      <PageHeader title="Certificats d’authenticité" />
      <FeatureToggle feature="certificates" label="Délivrer des certificats d’authenticité" onChanged={() => query.reload()}>
        Activé : chaque pièce vendue reçoit automatiquement son certificat au paiement (numéro, code de vérification, photo, propriétaire).
        Le client le retrouve dans l’e-mail d’expédition et dans « Mon compte », et toute personne peut le vérifier en ligne en scannant le QR code de la carte.
        Désactivé : aucun certificat n’est créé et les pages de certificat ne s’affichent plus.
      </FeatureToggle>

      {settings && (
        <Card className="mb-6 grid gap-4 p-5 sm:grid-cols-3">
          <Field label="Technique indiquée par défaut" className="sm:col-span-2" error={errors.technique}>
            <textarea className={inputCls} rows={2} maxLength={400} value={settings.technique} onChange={(e) => setSettings({ ...settings, technique: e.target.value })} />
          </Field>
          <Field label="Signature" hint="Votre prénom, affiché comme une signature" error={errors.signature}>
            <input className={inputCls} maxLength={60} value={settings.signature} onChange={(e) => setSettings({ ...settings, signature: e.target.value })} />
            {settings.signature && <span className="mt-2 block -rotate-3 text-4xl leading-none text-amber-900" style={{ fontFamily: "'Great Vibes', cursive" }} aria-hidden="true">{settings.signature}</span>}
          </Field>
          <div className="sm:col-span-3"><Btn onClick={saveSettings} loading={busy === 'settings'}>Enregistrer les réglages</Btn></div>
        </Card>
      )}

      <Card className="mb-6 p-5">
        <form className="flex flex-wrap items-start gap-3" onSubmit={issue} noValidate>
          <Field label="Créer les certificats d’une commande déjà payée" hint="Pour une commande passée avant l’activation. Sans doublon si elle en a déjà." error={errors.order}>
            <input className={`${inputCls} w-48`} value={orderRef} onChange={(e) => setOrderRef(e.target.value)} placeholder="CMD-1042" />
          </Field>
          <div className="sm:pt-6"><Btn type="submit" loading={busy === 'issue'} disabled={!orderRef.trim()}>Créer</Btn></div>
        </form>
      </Card>

      {message && <p className="mb-4 rounded-lg bg-emerald-100 px-4 py-3 text-sm text-emerald-900" role="status">{message}</p>}
      {(error || query.error) && <div className="mb-4"><ErrorBox error={error ?? query.error} onRetry={query.error ? query.reload : undefined} /></div>}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input className={`${inputCls} max-w-xs`} placeholder="Rechercher (n°, code, commande, pièce, nom)" aria-label="Rechercher un certificat"
          value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        {list.length > 0 && <Btn variant="ghost" onClick={() => print(list.filter((c) => !c.revoked))}>Imprimer les cartes de cette page</Btn>}
      </div>
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="text-black/70">
                <th className="px-4 py-3 font-medium">N°</th>
                <th className="px-4 py-3 font-medium">Pièce</th>
                <th className="px-4 py-3 font-medium">Commande</th>
                <th className="px-4 py-3 font-medium">Propriétaire</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} className={`border-t border-sand-200 align-top ${c.revoked ? 'opacity-60' : ''}`}>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">{c.number}<span className="block text-black/60">{c.code}</span></td>
                  <td className="px-4 py-3">{c.piece}{c.custom && <span className="block text-xs text-black/70">{c.custom}</span>}{c.revoked && <span className="ml-1 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-900">Annulé</span>}</td>
                  <td className="px-4 py-3"><a className="underline" href={`/admin/commandes?q=${c.order}`}>{c.order}</a><span className="block text-xs text-black/70">{when(c.issuedAt)}</span></td>
                  <td className="px-4 py-3">{c.owner}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <Btn variant="ghost" onClick={() => setEditing(c)}>Modifier</Btn>
                      <Btn variant="ghost" onClick={() => print([c])} disabled={c.revoked}>Carte</Btn>
                      <a className="self-center text-sm underline" href={certificateUrl(c.code)} target="_blank" rel="noreferrer">Voir</a>
                    </div>
                  </td>
                </tr>
              ))}
              {!query.loading && list.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-8 text-center">{search ? 'Aucun certificat ne correspond.' : 'Aucun certificat pour le moment : ils seront créés aux prochaines commandes payées.'}</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {query.loading && list.length === 0 && <Loading />}
      </Card>
      {meta && meta.pageCount > 1 && <div className="mt-4"><Pagination page={meta.page} pageCount={meta.pageCount} size={meta.perPage} total={meta.total} onPage={setPage} onSize={() => setPage(1)} /></div>}
    </>
  );
}

function EditForm({ cert, onClose, onSaved }) {
  const [form, setForm] = useState({ technique: cert.technique ?? '', story: cert.story ?? '', owner: cert.owner, revoked: cert.revoked });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { await api.certificates.update(cert.id, form); onSaved(); } // PUT /api/admin/certificates/{id}
    catch (err) { const v = fieldErrors(err); setErrors(v); if (!Object.keys(v).length) setError(err); setBusy(false); }
  };
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => !busy && onClose()}>
      <form role="dialog" aria-modal="true" onSubmit={submit} noValidate className="grid max-h-[90vh] w-full max-w-xl gap-4 overflow-y-auto rounded-xl bg-sand-50 p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-semibold">Certificat n° {cert.number} — {cert.piece}</h2>
        <Field label="Histoire de la pièce (facultatif)" hint="Inspiration, anecdote de création… affichée sur le certificat" error={errors.story}>
          <textarea className={inputCls} rows={4} maxLength={2000} value={form.story} onChange={set('story')} placeholder="Ce renard m’a été inspiré par une balade d’automne en forêt…" />
        </Field>
        <Field label="Technique" error={errors.technique}><textarea className={inputCls} rows={2} maxLength={400} value={form.technique} onChange={set('technique')} /></Field>
        <Field label="Propriétaire affiché" hint="Prénom et initiale, par discrétion" error={errors.owner}><input className={inputCls} maxLength={60} value={form.owner} onChange={set('owner')} /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.revoked} onChange={set('revoked')} /> Certificat annulé (commande remboursée, erreur…)</label>
        {error && <ErrorBox error={error} />}
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onClose} disabled={busy}>Annuler</Btn>
          <Btn type="submit" loading={busy}>Enregistrer</Btn>
        </div>
      </form>
    </div>
  );
}
